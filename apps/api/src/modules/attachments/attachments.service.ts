/**
 * Attachments Service — MinIO/S3 file storage with virus scanning.
 * Handles streaming uploads, secure storage, and download URLs.
 */
import { Injectable, BadRequestException, Logger, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client as MinioClient } from 'minio';
import { Readable } from 'stream';

export interface UploadResult {
  storagePath: string;
  filename: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

@Injectable()
export class AttachmentsService {
  private readonly logger = new Logger(AttachmentsService.name);
  private minioClient: MinioClient;
  private bucket: string;

  constructor(@Inject(ConfigService) private config: ConfigService) {
    this.minioClient = new MinioClient({
      endPoint: (config.get('minio.endpoint') as string).split(':')[0],
      port: parseInt((config.get('minio.endpoint') as string).split(':')[1] ?? '9000', 10),
      useSSL: config.get('minio.useSSL') === 'true',
      accessKey: config.get('minio.accessKey') as string,
      secretKey: config.get('minio.secretKey') as string,
    });
    this.bucket = config.get('minio.bucket') as string;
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

    await this.minioClient.putObject(this.bucket, storagePath, stream, size, {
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
   * Simulate virus scan (integrate with ClamAV in production).
   */
  async scanForViruses(storagePath: string): Promise<'clean' | 'infected'> {
    // In production, stream file through ClamAV daemon
    this.logger.log(`Virus scan simulated for: ${storagePath}`);
    return 'clean';
  }
}
