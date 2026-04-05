import { Worker, WorkerOptions } from 'bullmq';
import { getRedisConnection } from '../config/redis';
import { VideoProcessingJob } from '../types';
import { processVideoJob } from './processors/videoProcessor';
import { logger } from '../utils/logger';

const QUEUE_NAME = 'video-processing';

const workerOptions: WorkerOptions = {
  connection: getRedisConnection(),
  concurrency: 2, // Process 2 videos simultaneously
  limiter: {
    max: 5,
    duration: 60000, // 5 jobs per minute global rate limit
  },
};

export function startVideoWorker(): Worker<VideoProcessingJob> {
  const worker = new Worker<VideoProcessingJob>(
    QUEUE_NAME,
    processVideoJob,
    workerOptions,
  );

  worker.on('active', (job) => {
    logger.info('Video job started', { jobId: job.id, videoId: job.data.videoId });
  });

  worker.on('completed', (job) => {
    logger.info('Video job completed', { jobId: job.id, videoId: job.data.videoId });
  });

  worker.on('failed', (job, err) => {
    logger.error('Video job failed', {
      jobId: job?.id,
      videoId: job?.data.videoId,
      error: err.message,
      attemptsMade: job?.attemptsMade,
    });
  });

  worker.on('stalled', (jobId) => {
    logger.warn('Video job stalled', { jobId });
  });

  worker.on('error', (err: Error) => {
    logger.error('Worker error', { error: err.message });
  });

  logger.info('Video processing worker started', { concurrency: workerOptions.concurrency });

  return worker;
}
