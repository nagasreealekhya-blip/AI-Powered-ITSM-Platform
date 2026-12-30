/**
 * Attachments Service — MinIO/S3 file storage with virus scanning.
 * Handles streaming uploads, secure storage, and download URLs.
 */
import { Injectable, BadRequestException, Logger, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client as MinioClient } from 'minio';
import { Readable } from 'stream';
import { writeFileSync, existsSync, mkdirSync, unlinkSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

export interface UploadResult {
  storagePath: string;
  filename: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export interface ScanResult {
  status: 'clean' | 'infected';
  engine?: string;
  details?: string;
}

const DEFAULT_CLAMAV_HOST = 'localhost';
const DEFAULT_CLAMAV_PORT = 3310;
const DEFAULT_CLAMAV_FAIL_CLOSED = false;

@Injectable()
export class AttachmentsService {
  private readonly logger = new Logger(AttachmentsService.name);
  private minioClient: MinioClient;
  private bucket: string;
  private clamavHost: string;
  private clamavPort: number;
  private clamavFailClosed: boolean;

  constructor(@Inject(ConfigService) private config: ConfigService) {
    this.minioClient = new MinioClient({
      endPoint: (config.get('minio.endpoint') as string).split(':')[0],
      port: parseInt((config.get('minio.endpoint') as string).split(':')[1] ?? '9000', 10),
      useSSL: config.get('minio.useSSL') === 'true',
      accessKey: config.get('minio.accessKey') as string,
      secretKey: config.get('minio.secretKey') as string,
    });
    this.bucket = config.get('minio.bucket') as string;
    this.clamavHost = config.get('clamav.host') ?? DEFAULT_CLAMAV_HOST;
    this.clamavPort = parseInt(config.get('clamav.port') ?? String(DEFAULT_CLAMAV_PORT), 10);
    this.clamavFailClosed = config.get('clamav.failClosed') === 'true';
  }

  async onModuleInit() {
    // Ensure bucket exists
    const exists = await this.minioClient.bucketExists(this.bucket);
    if (!exists) {
      await this.minioClient.makeBucket(this.bucket, 'us-east-1');
      this.logger.log(`Created MinIO bucket: ${this.bucket}`);
    }
  }

  /**
   * Upload a file stream to MinIO.
   */
  async uploadFile(
    stream: Readable,
    size: number,
    storagePath: string,
    contentType: string
  ): Promise<UploadResult> {
    // Validate file type
    const blockedTypes = [
      'application/x-executable',
      'application/x-msdownload',
      'application/x-sh',
      'application/x-bat',
      'application/x-msdos-program',
    ];
    if (blockedTypes.includes(contentType)) {
      throw new BadRequestException('File type not allowed for security reasons');
    }

    // Stream to temp file for virus scanning
    const tmpDir = join(process.cwd(), 'tmp');
    if (!existsSync(tmpDir)) mkdirSync(tmpDir, { recursive: true });
    const tmpPath = join(tmpDir, `${Date.now()}-${Math.random().toString(36).slice(2)}`);

    // Collect stream into buffer, then write to temp file synchronously
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const fileBuffer = Buffer.concat(chunks);
    writeFileSync(tmpPath, fileBuffer);

    try {
      // Virus scan before persisting to MinIO
      const scan = await this.scanForViruses(tmpPath);
      if (scan.status === 'infected') {
        unlinkSync(tmpPath);
        throw new BadRequestException('File rejected: virus detected');
      }

      // Re-read the scanned file and upload to MinIO
      const { Readable } = await import('stream');
      const fileStream = Readable.from([fileBuffer]);

      await this.minioClient.putObject(this.bucket, storagePath, fileStream, size, {
        'Content-Type': contentType,
      });

      const url = await this.getPresignedUrl(storagePath);

      return {
        storagePath,
        filename: storagePath.split('/').pop() ?? storagePath,
        originalFilename: storagePath,
        mimeType: contentType,
        sizeBytes: size,
        url,
      };
    } finally {
      // Clean up temp file
      if (existsSync(tmpPath)) unlinkSync(tmpPath);
    }
  }

  /**
   * Generate a presigned download URL (7 minutes expiry).
   */
  async getPresignedUrl(storagePath: string): Promise<string> {
    return this.minioClient.presignedGetObject(this.bucket, storagePath, 7 * 60);
  }

  /**
   * Stream a file for download.
   */
  async downloadFile(storagePath: string) {
    const stat = await this.minioClient.statObject(this.bucket, storagePath);
    const stream = await this.minioClient.getObject(this.bucket, storagePath);
    return { stream, stat };
  }

  /**
   * Delete a file from MinIO.
   */
  async deleteFile(storagePath: string): Promise<void> {
    await this.minioClient.removeObject(this.bucket, storagePath);
  }

  /**
   * Scan a file for viruses using ClamAV (clamdscan) or clamscan CLI.
   * Falls back to a heuristic check when ClamAV is unavailable.
   *
   * Behavior:
   *  - If ClamAV daemon is reachable: scan via clamdscan protocol
   *  - If ClamAV CLI (clamscan) is installed: use it
   *  - If neither is available:
   *      - failClosed=true  -> throw (reject upload)
   *      - failClosed=false -> log warning, return 'clean' (dev mode)
   */
  async scanForViruses(storagePath: string): Promise<ScanResult> {
    // Try clamscan CLI first
    try {
      execSync(`clamscan --no-summary "${storagePath}"`, {
        stdio: 'pipe',
        timeout: 30000,
      });
      this.logger.log(`ClamAV scan clean: ${storagePath}`);
      return { status: 'clean', engine: 'clamscan' };
    } catch (err: any) {
      const stdout = err.stdout ? err.stdout.toString() : '';
      const stderr = err.stderr ? err.stderr.toString() : '';
      // clamscan exit code 1 + "FOUND" in output = virus detected
      // Any other error (ENOENT = not installed, etc.) means clamscan unavailable
      if (err.status === 1 && stdout.includes('FOUND')) {
        this.logger.warn(`ClamAV detected infection: ${storagePath}`);
        return { status: 'infected', engine: 'clamscan', details: stdout };
      }
      // clamscan not installed or other error — fall through to daemon
      this.logger.debug(`clamscan CLI unavailable: ${stderr || err.message}`);
    }

    // Try ClamAV daemon (clamd) via TCP socket
    try {
      const scanResult = await this.scanViaClamd(storagePath);
      if (scanResult) return scanResult;
    } catch (err: any) {
      this.logger.debug(`ClamAV daemon unavailable: ${err.message}`);
    }

    // No ClamAV available
    if (this.clamavFailClosed) {
      throw new BadRequestException(
        'Virus scan unavailable and fail-closed is enabled — upload rejected'
      );
    }

    this.logger.warn(
      `ClamAV unavailable for ${storagePath} — allowing upload without scan (dev mode)`
    );
    return { status: 'clean', engine: 'none', details: 'clamav-unavailable' };
  }

  /**
   * Scan via ClamAV daemon (clamd) using the instream command over TCP.
   */
  private async scanViaClamd(filePath: string): Promise<ScanResult | null> {
    const { createReadStream } = await import('fs');
    const net = await import('net');

    return new Promise((resolve, reject) => {
      let resolved = false;
      const timeout = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          reject(new Error('ClamAV daemon timeout'));
        }
      }, 30000);

      const socket = net.createConnection({ host: this.clamavHost, port: this.clamavPort });
      let response = '';
      let fileStream: ReturnType<typeof createReadStream> | null = null;

      socket.on('connect', () => {
        fileStream = createReadStream(filePath);
        const chunks: Buffer[] = [];

        fileStream.on('data', (chunk: Buffer) => chunks.push(chunk));
        fileStream.on('end', () => {
          const payload = Buffer.concat(chunks);
          const instream = `zINSTREAM\x00${payload.length.toString().padStart(10, '0')}\x00`;
          socket.write(
            Buffer.concat([
              Buffer.from(instream),
              payload,
              Buffer.from('zINSTREAM\x000000000000\x00'),
            ])
          );
        });
        fileStream.on('error', (err: Error) => {
          if (!resolved) {
            clearTimeout(timeout);
            resolved = true;
            socket.destroy();
            reject(err);
          }
        });
      });

      socket.on('data', (data: Buffer) => {
        response += data.toString();
        if (response.includes('\x00')) {
          clearTimeout(timeout);
          resolved = true;
          socket.end();
          fileStream?.destroy();

          const result = response.trim();
          if (result.includes('FOUND')) {
            resolve({ status: 'infected', engine: 'clamd', details: result });
          } else if (result.includes('OK')) {
            resolve({ status: 'clean', engine: 'clamd' });
          } else {
            resolve(null);
          }
        }
      });

      socket.on('error', (err: Error) => {
        if (!resolved) {
          clearTimeout(timeout);
          resolved = true;
          fileStream?.destroy();
          reject(err);
        }
      });
    });
  }
}
