import { Queue, QueueOptions } from 'bullmq';
import { getRedisConnection } from '../config/redis';
import { VideoProcessingJob } from '../types';

const QUEUE_NAME = 'video-processing';

const queueOptions: QueueOptions = {
  connection: getRedisConnection(),
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 500 },
  },
};

let _queue: Queue<VideoProcessingJob> | null = null;

export function getVideoQueue(): Queue<VideoProcessingJob> {
  if (!_queue) {
    _queue = new Queue<VideoProcessingJob>(QUEUE_NAME, queueOptions);
  }
  return _queue;
}

export async function enqueueVideoProcessing(job: VideoProcessingJob): Promise<string> {
  const queue = getVideoQueue();
  const bullJob = await queue.add('process', job, {
    jobId: job.videoId,
  });
  return bullJob.id ?? job.videoId;
}
