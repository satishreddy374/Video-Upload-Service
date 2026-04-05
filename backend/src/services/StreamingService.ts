import { Request, Response } from 'express';
import { VideoRepository } from '../repositories/VideoRepository';
import { getStorageDriver } from '../storage/StorageFactory';
import { LocalStorageDriver } from '../storage/LocalStorageDriver';
import { ApiError } from '../utils/ApiError';
import { VideoStatus } from '../types';
import { logger } from '../utils/logger';

const STREAM_CHUNK_SIZE = 1024 * 1024; // 1MB chunks

export class StreamingService {
  constructor(private readonly videoRepo: VideoRepository) {}

  async streamVideo(
    videoId: string,
    userId: string,
    tenantId: string,
    req: Request,
    res: Response,
  ): Promise<void> {
    const video = await this.videoRepo.findByIdUserAndTenant(videoId, userId, tenantId);

    if (!video) {
      throw ApiError.notFound('Video not found');
    }

    if (video.status !== VideoStatus.COMPLETED) {
      throw ApiError.badRequest(`Video is not ready for streaming. Current status: ${video.status}`);
    }

    const storage = getStorageDriver();
    const fileSize = video.fileSize;
    const rangeHeader = req.headers.range;

    if (!rangeHeader) {
      // No range header — serve full file (initial request or non-range-capable client)
      res.writeHead(200, {
        'Content-Type': video.mimeType,
        'Content-Length': fileSize,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });

      const stream = storage.getReadStream(video.storageKey);
      stream.pipe(res);

      stream.on('error', (err: Error) => {
        logger.error('Stream error (full)', { videoId, error: err.message });
        if (!res.headersSent) {
          res.status(500).end();
        }
      });

      return;
    }

    // ── Parse HTTP Range header ───────────────────────────────────────────────
    const parts = rangeHeader.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : Math.min(start + STREAM_CHUNK_SIZE - 1, fileSize - 1);

    if (start >= fileSize || end >= fileSize || start > end) {
      res.writeHead(416, {
        'Content-Range': `bytes */${fileSize}`,
      });
      res.end();
      return;
    }

    const chunkSize = end - start + 1;

    logger.debug('Video range request', { videoId, start, end, chunkSize });

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': video.mimeType,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });

    const stream = storage.getReadStream(video.storageKey, { start, end });

    stream.pipe(res);

    stream.on('error', (err: Error) => {
      logger.error('Stream error (range)', { videoId, start, end, error: err.message });
      if (!res.headersSent) {
        res.status(500).end();
      }
    });

    // Increment view count asynchronously (non-blocking, only on first chunk)
    if (start === 0) {
      this.videoRepo.incrementViewCount(videoId).catch((err: Error) => {
        logger.warn('Failed to increment view count', { videoId, error: err.message });
      });
    }
  }

  async getThumbnail(
    videoId: string,
    userId: string,
    tenantId: string,
    res: Response,
  ): Promise<void> {
    const video = await this.videoRepo.findByIdUserAndTenant(videoId, userId, tenantId);

    if (!video) {
      throw ApiError.notFound('Video not found');
    }

    if (!video.thumbnailKey) {
      throw ApiError.notFound('Thumbnail not available');
    }

    const storage = getStorageDriver();
    const exists = await storage.exists(video.thumbnailKey);

    if (!exists) {
      throw ApiError.notFound('Thumbnail file not found in storage');
    }

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    const stream = storage.getReadStream(video.thumbnailKey);
    stream.pipe(res);
  }
}
