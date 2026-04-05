import path from 'path';
import { Types } from 'mongoose';
import { VideoRepository } from '../repositories/VideoRepository';
import { getStorageDriver } from '../storage/StorageFactory';
import { enqueueVideoProcessing } from '../workers/videoQueue';
import { ApiError } from '../utils/ApiError';
import { VideoStatus, VideoFilterQuery, SensitivityLabel } from '../types';
import { IVideo } from '../models/Video';
import { buildPaginationMeta } from '../utils/ApiResponse';
import { logger } from '../utils/logger';
import { env } from '../config/env';
import { v4 as uuidv4 } from 'uuid';

interface UploadVideoDto {
  userId: string;
  tenantId: string;
  title: string;
  description?: string;
  file: Express.Multer.File;
}

interface VideoListResponse {
  videos: IVideo[];
  meta: ReturnType<typeof buildPaginationMeta>;
}

export class VideoService {
  constructor(private readonly videoRepo: VideoRepository) {}

  async uploadVideo(dto: UploadVideoDto): Promise<IVideo> {
    const { userId, tenantId, title, description, file } = dto;

    // Build a structured storage key: tenantId/userId/uuid.ext
    const ext = path.extname(file.originalname).toLowerCase();
    const storageKey = `${tenantId}/${userId}/${uuidv4()}${ext}`;

    const storage = getStorageDriver();

    // Move file to permanent storage location
    const stored = await storage.store(file.path, storageKey, file.mimetype);

    // Persist video metadata
    const video = await this.videoRepo.create({
      userId: new Types.ObjectId(userId),
      tenantId,
      title,
      description,
      originalName: file.originalname,
      mimeType: file.mimetype,
      fileSize: stored.size,
      storageKey,
    });

    // Enqueue async processing job
    await enqueueVideoProcessing({
      videoId: video.id as string,
      userId,
      tenantId,
      filePath: file.path,
      storageKey,
      originalName: file.originalname,
      mimeType: file.mimetype,
      fileSize: stored.size,
    });

    logger.info('Video upload initiated', {
      videoId: video.id,
      storageKey,
      fileSize: stored.size,
    });

    return video;
  }

  async listVideos(
    userId: string,
    tenantId: string,
    filters: VideoFilterQuery,
  ): Promise<VideoListResponse> {
    const { videos, total } = await this.videoRepo.findWithFilters(userId, tenantId, filters);
    const meta = buildPaginationMeta(filters.page, filters.limit, total);
    return { videos, meta };
  }

  async getVideo(videoId: string, userId: string, tenantId: string): Promise<IVideo> {
    const video = await this.videoRepo.findByIdUserAndTenant(videoId, userId, tenantId);
    if (!video) {
      throw ApiError.notFound('Video not found');
    }
    return video;
  }

  async deleteVideo(videoId: string, userId: string, tenantId: string): Promise<void> {
    const video = await this.videoRepo.findByIdUserAndTenant(videoId, userId, tenantId);
    if (!video) {
      throw ApiError.notFound('Video not found');
    }

    if (video.status === VideoStatus.PROCESSING) {
      throw ApiError.conflict('Cannot delete a video that is currently being processed');
    }

    const storage = getStorageDriver();
    await Promise.all([
      storage.delete(video.storageKey).catch((err: Error) => {
        logger.warn('Storage delete failed', { key: video.storageKey, error: err.message });
      }),
      video.thumbnailKey
        ? storage.delete(video.thumbnailKey).catch(() => { /* non-critical */ })
        : Promise.resolve(),
      this.videoRepo.delete(videoId),
    ]);

    logger.info('Video deleted', { videoId, userId });
  }

  async getVideoStats(
    userId: string,
    tenantId: string,
  ): Promise<{
    total: number;
    byStatus: Record<string, number>;
    bySensitivity: Record<string, number>;
  }> {
    const statusCounts = await this.videoRepo.countByUserAndStatus(userId, tenantId);
    const total = Object.values(statusCounts).reduce((sum, n) => sum + n, 0);

    // Sensitivity breakdown
    const { videos: allCompleted } = await this.videoRepo.findWithFilters(userId, tenantId, {
      page: 1,
      limit: 10000,
      status: VideoStatus.COMPLETED,
    });

    const bySensitivity: Record<string, number> = {
      [SensitivityLabel.SAFE]: 0,
      [SensitivityLabel.FLAGGED]: 0,
      [SensitivityLabel.UNANALYZED]: 0,
    };

    for (const v of allCompleted) {
      const label = v.sensitivity?.label ?? SensitivityLabel.UNANALYZED;
      bySensitivity[label] = (bySensitivity[label] ?? 0) + 1;
    }

    return { total, byStatus: statusCounts, bySensitivity };
  }
}
