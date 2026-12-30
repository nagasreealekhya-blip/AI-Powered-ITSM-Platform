/**
 * Attachment Service Unit Tests
 * Covers file upload, virus scanning, presigned URLs.
 */
import { AttachmentsService } from '../../modules/attachments/attachments.service';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { Client as MinioClient } from 'minio';
import { Readable } from 'stream';

jest.mock('minio', () => ({
  Client: jest.fn(),
}));

describe('AttachmentsService', () => {
  let service: AttachmentsService;
  let mockConfig: any;
  let mockMinioClient: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockConfig = {
      get: jest.fn((key: string) => {
        const defaults: Record<string, any> = {
          'minio.endpoint': 'localhost:9000',
          'minio.useSSL': 'false',
          'minio.accessKey': 'minioadmin',
          'minio.secretKey': 'minioadmin',
          'minio.bucket': 'itsm-attachments',
        };
        return defaults[key];
      }),
    };

    mockMinioClient = {
      bucketExists: jest.fn().mockResolvedValue(true),
      putObject: jest.fn().mockResolvedValue({}),
      presignedGetObject: jest.fn().mockResolvedValue('https://minio.example.com/file.txt'),
      makeBucket: jest.fn().mockResolvedValue({}),
    };

    (MinioClient as jest.Mock).mockImplementation(() => mockMinioClient);

    service = new AttachmentsService(mockConfig);
  });

  describe('constructor', () => {
    it('should initialize MinIO client with config', async () => {
      await service.onModuleInit();

      expect(MinioClient).toHaveBeenCalledWith({
        endPoint: 'localhost',
        port: 9000,
        useSSL: false,
        accessKey: 'minioadmin',
        secretKey: 'minioadmin',
      });
      expect(mockMinioClient.bucketExists).toHaveBeenCalledWith('itsm-attachments');
    });

    it('should create bucket if not exists', async () => {
      mockConfig.get = jest.fn((key: string) => {
        const defaults: Record<string, any> = {
          'minio.endpoint': 'localhost:9000',
          'minio.useSSL': 'false',
          'minio.accessKey': 'minioadmin',
          'minio.secretKey': 'minioadmin',
          'minio.bucket': 'new-bucket',
        };
        return defaults[key];
      });
      mockMinioClient.bucketExists = jest.fn().mockResolvedValue(false);

      service = new AttachmentsService(mockConfig);
      await service.onModuleInit();

      expect(mockMinioClient.makeBucket).toHaveBeenCalledWith('new-bucket', 'us-east-1');
    });
  });

  describe('uploadFile', () => {
    it('should upload a file and return upload result', async () => {
      await service.onModuleInit();

      const stream = Readable.from([Buffer.from('hello world')]);
      const result = await service.uploadFile(
        stream,
        1024,
        'attachments/ticket-1/file.txt',
        'text/plain'
      );

      expect(mockMinioClient.putObject).toHaveBeenCalledWith(
        'itsm-attachments',
        'attachments/ticket-1/file.txt',
        expect.any(Readable),
        1024,
        { 'Content-Type': 'text/plain' }
      );
      expect(mockMinioClient.presignedGetObject).toHaveBeenCalledWith(
        'itsm-attachments',
        'attachments/ticket-1/file.txt',
        420
      );
      expect(result.storagePath).toBe('attachments/ticket-1/file.txt');
      expect(result.filename).toBe('file.txt');
      expect(result.sizeBytes).toBe(1024);
      expect(result.mimeType).toBe('text/plain');
    });

    it('should throw BadRequestException for blocked file types', async () => {
      await service.onModuleInit();

      const stream = { pipe: jest.fn() } as any;

      await expect(
        service.uploadFile(
          stream,
          1024,
          'attachments/ticket-1/malware.exe',
          'application/x-msdownload'
        )
      ).rejects.toThrow(BadRequestException);
    });
  });
});
