import mongoose, { Document, Schema, Model, Types } from 'mongoose';
import { VideoStatus, SensitivityLabel } from '../types';

export interface ISensitivityResult {
  label: SensitivityLabel;
  confidence: number;
  processingDurationMs: number;
  analyzedAt: Date;
  metadata: {
    framesAnalyzed: number;
    flaggedSegments: Array<{ startTime: number; endTime: number; reason: string }>;
    modelVersion: string;
  };
}

export interface IVideoProbe {
  duration: number;
  width: number;
  height: number;
  frameRate: number;
  bitRate: number;
  codec: string;
  format: string;
}

export interface IVideo extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tenantId: string;
  title: string;
  description?: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  storageKey: string;
  thumbnailKey?: string;
  status: VideoStatus;
  sensitivity: ISensitivityResult | null;
  probe: IVideoProbe | null;
  processingError?: string;
  processingStartedAt?: Date;
  processingCompletedAt?: Date;
  streamUrl?: string;
  tags: string[];
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const sensitivityResultSchema = new Schema<ISensitivityResult>(
  {
    label: { type: String, enum: Object.values(SensitivityLabel), required: true },
    confidence: { type: Number, min: 0, max: 1, required: true },
    processingDurationMs: { type: Number, required: true },
    analyzedAt: { type: Date, required: true },
    metadata: {
      framesAnalyzed: { type: Number, required: true },
      flaggedSegments: [
        {
          startTime: Number,
          endTime: Number,
          reason: String,
        },
      ],
      modelVersion: { type: String, required: true },
    },
  },
  { _id: false },
);

const videoProbeSchema = new Schema<IVideoProbe>(
  {
    duration: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    frameRate: { type: Number, required: true },
    bitRate: { type: Number, required: true },
    codec: { type: String, required: true },
    format: { type: String, required: true },
  },
  { _id: false },
);

const videoSchema = new Schema<IVideo>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tenantId: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 256,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2048,
    },
    originalName: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
    },
    thumbnailKey: {
      type: String,
    },
    status: {
      type: String,
      enum: Object.values(VideoStatus),
      default: VideoStatus.PENDING,
      index: true,
    },
    sensitivity: {
      type: sensitivityResultSchema,
      default: null,
    },
    probe: {
      type: videoProbeSchema,
      default: null,
    },
    processingError: {
      type: String,
    },
    processingStartedAt: {
      type: Date,
    },
    processingCompletedAt: {
      type: Date,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    viewCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// ─── Compound indexes for multi-tenant queries ────────────────────────────────
videoSchema.index({ tenantId: 1, userId: 1, status: 1 });
videoSchema.index({ tenantId: 1, userId: 1, createdAt: -1 });
videoSchema.index({ tenantId: 1, 'sensitivity.label': 1 });
videoSchema.index({ title: 'text', description: 'text', tags: 'text' });

export const Video: Model<IVideo> = mongoose.model<IVideo>('Video', videoSchema);
