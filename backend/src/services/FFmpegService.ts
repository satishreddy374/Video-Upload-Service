import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import fs from 'fs';
import { env } from '../config/env';
import { VideoProbeData } from '../types';
import { logger } from '../utils/logger';
import { ApiError } from '../utils/ApiError';

if (env.FFMPEG_PATH) ffmpeg.setFfmpegPath(env.FFMPEG_PATH);
if (env.FFPROBE_PATH) ffmpeg.setFfprobePath(env.FFPROBE_PATH);

export class FFmpegService {
  async probeVideo(filePath: string): Promise<VideoProbeData> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(filePath, (err, metadata) => {
        if (err) {
          reject(new ApiError(422, `FFprobe failed: ${err.message}`));
          return;
        }

        const videoStream = metadata.streams.find((s) => s.codec_type === 'video');
        if (!videoStream) {
          reject(new ApiError(422, 'No video stream found in file'));
          return;
        }

        const frameRateRaw = videoStream.r_frame_rate ?? '0/1';
        const [num, den] = frameRateRaw.split('/').map(Number);
        const frameRate = den > 0 ? num / den : 0;

        resolve({
          duration: metadata.format.duration ?? 0,
          width: videoStream.width ?? 0,
          height: videoStream.height ?? 0,
          frameRate: Math.round(frameRate * 100) / 100,
          bitRate: parseInt(String(metadata.format.bit_rate ?? '0'), 10),
          codec: videoStream.codec_name ?? 'unknown',
          format: metadata.format.format_name ?? 'unknown',
        });
      });
    });
  }

  async extractThumbnail(
    inputPath: string,
    outputDir: string,
    filename: string,
    timestampSeconds = 1,
  ): Promise<string> {
    const thumbnailPath = path.join(outputDir, filename);

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .screenshots({
          timestamps: [timestampSeconds],
          filename,
          folder: outputDir,
          size: '640x360',
        })
        .on('end', () => resolve(thumbnailPath))
        .on('error', (err: Error) => {
          logger.warn('Thumbnail extraction failed', { error: err.message });
          reject(err);
        });
    });
  }

  async transcodeForStreaming(
    inputPath: string,
    outputPath: string,
    onProgress?: (percent: number) => void,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const command = ffmpeg(inputPath)
        .outputOptions([
          '-c:v libx264',
          '-crf 23',
          '-preset fast',
          '-c:a aac',
          '-b:a 128k',
          '-movflags +faststart', // Moves moov atom to front for streaming
          '-pix_fmt yuv420p',
        ])
        .output(outputPath);

      if (onProgress) {
        command.on('progress', (progress: { percent?: number }) => {
          onProgress(progress.percent ?? 0);
        });
      }

      command
        .on('end', () => resolve())
        .on('error', (err: Error) => {
          logger.error('FFmpeg transcode failed', { error: err.message, inputPath });
          reject(new ApiError(500, `Transcoding failed: ${err.message}`, undefined, false));
        })
        .run();
    });
  }

  async validateVideoFile(filePath: string): Promise<boolean> {
    try {
      const data = await this.probeVideo(filePath);
      return data.duration > 0 && data.width > 0 && data.height > 0;
    } catch {
      return false;
    }
  }
}

export const ffmpegService = new FFmpegService();
