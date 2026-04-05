import { Job } from 'bullmq';
import path from 'path';
import fs from 'fs';
import { VideoProcessingJob, SocketEvent, ProcessingProgressPayload } from '../../types';
import { VideoRepository } from '../../repositories/VideoRepository';
import { FFmpegService } from '../../services/FFmpegService';
import { SensitivityAnalysisService } from '../../services/SensitivityAnalysisService';
import { getStorageDriver } from '../../storage/StorageFactory';
import { LocalStorageDriver } from '../../storage/LocalStorageDriver';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';
import { getSocketServer } from '../../sockets/socketServer';

const videoRepo = new VideoRepository();
const ffmpegService = new FFmpegService();
const sensitivityService = new SensitivityAnalysisService();

export async function processVideoJob(job: Job<VideoProcessingJob>): Promise<void> {
  const { videoId, userId, tenantId, filePath, storageKey, mimeType } = job.data;

  const emitProgress = (payload: ProcessingProgressPayload): void => {
    const io = getSocketServer();
    if (io) {
      io.to(`user:${userId}`).emit(SocketEvent.PROCESSING_PROGRESS, payload);
    }
  };

  try {
    logger.info('Video processing started', { videoId, jobId: job.id });

    // ── Stage 1: Mark as processing ──────────────────────────────────────────
    await videoRepo.setProcessingStarted(videoId);
    emitProgress({ videoId, stage: 'validation', progress: 10, message: 'Validating video file...' });

    // ── Stage 2: Probe the video ──────────────────────────────────────────────
    const storage = getStorageDriver();
    let localFilePath = filePath;

    // For local storage, resolve the absolute path
    if (storage instanceof LocalStorageDriver) {
      localFilePath = storage.getAbsolutePath(storageKey);
    }

    const isValid = await ffmpegService.validateVideoFile(localFilePath);
    if (!isValid) {
      throw new Error('Video file failed validation — corrupt or unsupported format');
    }

    const probe = await ffmpegService.probeVideo(localFilePath);

    emitProgress({ videoId, stage: 'ffmpeg', progress: 30, message: 'Extracting metadata...' });

    // ── Stage 3: Extract thumbnail ────────────────────────────────────────────
    const thumbnailDir = path.join(env.UPLOADS_DIR, 'thumbnails');
    const thumbnailFilename = `${videoId}.jpg`;
    let thumbnailKey: string | undefined;

    try {
      await ffmpegService.extractThumbnail(localFilePath, thumbnailDir, thumbnailFilename);

      const thumbLocalPath = path.join(thumbnailDir, thumbnailFilename);
      const thumbStorageKey = `thumbnails/${thumbnailFilename}`;
      await storage.store(thumbLocalPath, thumbStorageKey, 'image/jpeg');
      thumbnailKey = thumbStorageKey;
    } catch (thumbErr) {
      logger.warn('Thumbnail extraction failed, continuing', {
        videoId,
        error: (thumbErr as Error).message,
      });
    }

    emitProgress({ videoId, stage: 'ffmpeg', progress: 50, message: 'Processing video...' });

    // ── Stage 4: Sensitivity Analysis ─────────────────────────────────────────
    emitProgress({
      videoId,
      stage: 'sensitivity',
      progress: 60,
      message: 'Running sensitivity analysis...',
    });

    const sensitivity = await sensitivityService.analyze(localFilePath, probe);

    emitProgress({ videoId, stage: 'sensitivity', progress: 85, message: 'Analysis complete' });

    // ── Stage 5: Finalize ──────────────────────────────────────────────────────
    emitProgress({ videoId, stage: 'finalizing', progress: 95, message: 'Finalizing...' });

    const updatedVideo = await videoRepo.setProcessingCompleted(videoId, {
      probe,
      sensitivity,
      thumbnailKey,
    });

    emitProgress({ videoId, stage: 'finalizing', progress: 100, message: 'Processing complete!' });

    const io = getSocketServer();
    if (io) {
      io.to(`user:${userId}`).emit(SocketEvent.PROCESSING_COMPLETED, {
        videoId,
        video: updatedVideo,
      });
    }

    logger.info('Video processing completed', {
      videoId,
      sensitivityLabel: sensitivity.label,
      confidence: sensitivity.confidence,
      duration: probe.duration,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown processing error';

    logger.error('Video processing failed', { videoId, jobId: job.id, error: message });

    await videoRepo.setProcessingFailed(videoId, message);

    const io = getSocketServer();
    if (io) {
      io.to(`user:${userId}`).emit(SocketEvent.PROCESSING_FAILED, {
        videoId,
        error: message,
      });
    }

    throw error; // Re-throw so BullMQ records the failure and retries
  }
}
