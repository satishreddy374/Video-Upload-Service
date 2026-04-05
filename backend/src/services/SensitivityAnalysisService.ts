/**
 * Sensitivity Analysis Service
 *
 * Simulated AI content classification engine.
 * Designed with a clean interface so a real ML/AI service can be swapped in
 * by replacing only this class — callers remain unchanged.
 *
 * Contract: analyze(filePath, probe) → SensitivityResult
 */
import path from 'path';
import { SensitivityLabel, SensitivityResult, VideoProbeData } from '../types';
import { logger } from '../utils/logger';

const MODEL_VERSION = 'simulated-v1.0.0';

interface AnalysisConfig {
  /**
   * Probability threshold above which content is classified as FLAGGED.
   * In production, this would be a tunable hyperparameter.
   */
  flagThreshold: number;
  samplingRateSeconds: number;
}

const DEFAULT_CONFIG: AnalysisConfig = {
  flagThreshold: 0.35,
  samplingRateSeconds: 5,
};

export class SensitivityAnalysisService {
  constructor(private readonly config: AnalysisConfig = DEFAULT_CONFIG) {}

  /**
   * Analyzes a video file for sensitive content.
   * Simulates frame sampling, analysis, and classification.
   * Replace this implementation with a real AI/ML inference call (e.g.,
   * AWS Rekognition, Google Video Intelligence, or a self-hosted model).
   */
  async analyze(filePath: string, probe: VideoProbeData): Promise<SensitivityResult> {
    const startTime = Date.now();

    logger.info('Sensitivity analysis started', {
      file: path.basename(filePath),
      duration: probe.duration,
    });

    // Simulate analysis time proportional to video duration
    const simulatedDuration = Math.min(probe.duration * 20, 3000); // cap at 3s
    await this.simulateProcessingDelay(simulatedDuration);

    const framesAnalyzed = Math.floor(probe.duration / this.config.samplingRateSeconds);
    const { label, confidence, flaggedSegments } = this.classifyContent(probe, framesAnalyzed);

    const processingDurationMs = Date.now() - startTime;

    const result: SensitivityResult = {
      label,
      confidence,
      processingDurationMs,
      analyzedAt: new Date(),
      metadata: {
        framesAnalyzed,
        flaggedSegments,
        modelVersion: MODEL_VERSION,
      },
    };

    logger.info('Sensitivity analysis completed', {
      file: path.basename(filePath),
      label,
      confidence,
      processingDurationMs,
    });

    return result;
  }

  /**
   * Core classification logic.
   * In production: replace with model inference.
   */
  private classifyContent(
    probe: VideoProbeData,
    framesAnalyzed: number,
  ): {
    label: SensitivityLabel;
    confidence: number;
    flaggedSegments: Array<{ startTime: number; endTime: number; reason: string }>;
  } {
    // Deterministic seeding from video characteristics (reproducible for same video)
    const seed = (probe.duration * probe.width * probe.height) % 1;
    const rawScore = this.pseudoRandom(seed);

    const flaggedSegments: Array<{ startTime: number; endTime: number; reason: string }> = [];

    if (rawScore > this.config.flagThreshold) {
      // Simulate a flagged segment near the middle of the video
      const midPoint = probe.duration / 2;
      flaggedSegments.push({
        startTime: Math.max(0, midPoint - 5),
        endTime: Math.min(probe.duration, midPoint + 5),
        reason: 'Simulated sensitive content detection',
      });
    }

    const label = rawScore > this.config.flagThreshold
      ? SensitivityLabel.FLAGGED
      : SensitivityLabel.SAFE;

    // Confidence is high when score is clearly above or below threshold
    const distanceFromThreshold = Math.abs(rawScore - this.config.flagThreshold);
    const confidence = 0.5 + distanceFromThreshold * 1.5;

    return {
      label,
      confidence: Math.min(Math.round(confidence * 1000) / 1000, 0.99),
      flaggedSegments,
    };
  }

  private pseudoRandom(seed: number): number {
    // Simple deterministic pseudo-random from seed
    const x = Math.sin(seed + 1) * 10000;
    return x - Math.floor(x);
  }

  private simulateProcessingDelay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const sensitivityAnalysisService = new SensitivityAnalysisService();
