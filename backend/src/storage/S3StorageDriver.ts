import AWS from 'aws-sdk';
import fs from 'fs';
import { StorageDriver, StoredFile } from '../types';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

export class S3StorageDriver implements StorageDriver {
  private readonly s3: AWS.S3;
  private readonly bucket: string;

  constructor() {
    this.s3 = new AWS.S3({
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      region: env.AWS_REGION,
    });
    this.bucket = env.AWS_S3_BUCKET;
  }

  async store(filePath: string, key: string, mimeType: string): Promise<StoredFile> {
    const fileStream = fs.createReadStream(filePath);
    const stat = await fs.promises.stat(filePath);

    await this.s3.upload({
      Bucket: this.bucket,
      Key: key,
      Body: fileStream,
      ContentType: mimeType,
      ServerSideEncryption: 'AES256',
    }).promise();

    // Clean up temp file after upload
    await fs.promises.unlink(filePath).catch(() => { /* ignore */ });

    return {
      key,
      url: `https://${this.bucket}.s3.${env.AWS_REGION}.amazonaws.com/${key}`,
      size: stat.size,
      mimeType,
      bucket: this.bucket,
    };
  }

  async delete(key: string): Promise<void> {
    await this.s3.deleteObject({ Bucket: this.bucket, Key: key }).promise();
  }

  async getSignedUrl(key: string, expiresInSeconds: number): Promise<string> {
    return this.s3.getSignedUrlPromise('getObject', {
      Bucket: this.bucket,
      Key: key,
      Expires: expiresInSeconds,
    });
  }

  getReadStream(key: string, range?: { start: number; end: number }): NodeJS.ReadableStream {
    const params: AWS.S3.GetObjectRequest = { Bucket: this.bucket, Key: key };
    if (range) {
      params.Range = `bytes=${range.start}-${range.end}`;
    }
    return this.s3.getObject(params).createReadStream();
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.s3.headObject({ Bucket: this.bucket, Key: key }).promise();
      return true;
    } catch {
      return false;
    }
  }

  async getMetadata(key: string): Promise<{ size: number; mimeType: string }> {
    const head = await this.s3.headObject({ Bucket: this.bucket, Key: key }).promise();
    return {
      size: head.ContentLength ?? 0,
      mimeType: head.ContentType ?? 'video/mp4',
    };
  }
}
