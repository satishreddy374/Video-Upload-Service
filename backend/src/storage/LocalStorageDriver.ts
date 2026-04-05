import fs from 'fs';
import path from 'path';
import { StorageDriver, StoredFile } from '../types';
import { ApiError } from '../utils/ApiError';

export class LocalStorageDriver implements StorageDriver {
  constructor(private readonly baseDir: string) {
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true });
    }
  }

  async store(filePath: string, key: string, mimeType: string): Promise<StoredFile> {
    const destPath = path.join(this.baseDir, key);
    const destDir = path.dirname(destPath);

    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    await fs.promises.rename(filePath, destPath);
    const stat = await fs.promises.stat(destPath);

    return {
      key,
      url: `/stream/${key}`,
      size: stat.size,
      mimeType,
    };
  }

  async delete(key: string): Promise<void> {
    const filePath = path.join(this.baseDir, key);
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
    }
  }

  async getSignedUrl(key: string, _expiresInSeconds: number): Promise<string> {
    // Local driver returns a relative URL (no signing needed in dev)
    return `/stream/${key}`;
  }

  getReadStream(key: string, range?: { start: number; end: number }): NodeJS.ReadableStream {
    const filePath = path.join(this.baseDir, key);
    if (!fs.existsSync(filePath)) {
      throw ApiError.notFound('Video file not found');
    }
    return fs.createReadStream(filePath, range);
  }

  async exists(key: string): Promise<boolean> {
    const filePath = path.join(this.baseDir, key);
    return fs.existsSync(filePath);
  }

  async getMetadata(key: string): Promise<{ size: number; mimeType: string }> {
    const filePath = path.join(this.baseDir, key);
    const stat = await fs.promises.stat(filePath);
    return { size: stat.size, mimeType: 'video/mp4' };
  }

  getAbsolutePath(key: string): string {
    return path.join(this.baseDir, key);
  }
}
