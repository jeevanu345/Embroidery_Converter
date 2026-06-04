import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '@/config';
import { logger } from '@/utils/logger';

class StorageService {
  private client: S3Client;
  private bucket: string;
  private initialized = false;

  constructor() {
    this.bucket = config.minio.bucket;
    this.client = new S3Client({
      endpoint: `http://${config.minio.endpoint}:${config.minio.port}`,
      region: 'us-east-1',
      credentials: {
        accessKeyId: config.minio.accessKey,
        secretAccessKey: config.minio.secretKey,
      },
      forcePathStyle: true,
      tls: config.minio.useSSL,
    });
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      // Check if bucket exists
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      logger.info({ bucket: this.bucket }, 'MinIO bucket already exists');
    } catch (err) {
      const error = err as { name?: string; $metadata?: { httpStatusCode?: number } };
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        // Create bucket
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        logger.info({ bucket: this.bucket }, 'Created MinIO bucket');
      } else {
        logger.error({ err }, 'Failed to check/initialize MinIO bucket');
        throw err;
      }
    }
    this.initialized = true;
  }

  async uploadFile(key: string, buffer: Buffer, contentType: string): Promise<string> {
    await this.ensureInitialized();

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    });

    await this.client.send(command);
    const url = `s3://${this.bucket}/${key}`;
    logger.debug({ key, size: buffer.length }, 'File uploaded to MinIO');
    return url;
  }

  async downloadFile(key: string): Promise<Buffer> {
    await this.ensureInitialized();

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    const response = await this.client.send(command);

    if (!response.Body) {
      throw new Error(`Empty response body for key: ${key}`);
    }

    // Convert stream to Buffer
    const chunks: Uint8Array[] = [];
    const stream = response.Body as AsyncIterable<Uint8Array>;
    for await (const chunk of stream) {
      chunks.push(chunk);
    }

    const buffer = Buffer.concat(chunks);
    return buffer;
  }

  async deleteFile(key: string): Promise<void> {
    await this.ensureInitialized();

    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    await this.client.send(command);
    logger.debug({ key }, 'File deleted from MinIO');
  }

  async getPresignedUrl(key: string, expiresInSeconds: number = 300): Promise<string> {
    await this.ensureInitialized();

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    const url = await getSignedUrl(this.client, command, {
      expiresIn: expiresInSeconds,
    });

    return url;
  }

  private async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }
  }
}

export const storage = new StorageService();
