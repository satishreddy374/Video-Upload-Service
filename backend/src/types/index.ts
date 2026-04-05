import { Request } from 'express';
import { Types } from 'mongoose';

// ─── User Roles ───────────────────────────────────────────────────────────────
export enum UserRole {
  VIEWER = 'viewer',
  EDITOR = 'editor',
  ADMIN = 'admin',
}

// ─── Video Status ─────────────────────────────────────────────────────────────
export enum VideoStatus {
  UPLOADING = 'uploading',
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

// ─── Sensitivity Classification ───────────────────────────────────────────────
export enum SensitivityLabel {
  SAFE = 'safe',
  FLAGGED = 'flagged',
  UNANALYZED = 'unanalyzed',
}

// ─── JWT Payload ──────────────────────────────────────────────────────────────
export interface JwtAccessPayload {
  sub: string;
  email: string;
  role: UserRole;
  tenantId: string;
  iat?: number;
  exp?: number;
}

export interface JwtRefreshPayload {
  sub: string;
  tokenFamily: string;
  iat?: number;
  exp?: number;
}

// ─── Authenticated Request ────────────────────────────────────────────────────
export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: UserRole;
    tenantId: string;
  };
}

// ─── API Response Envelope ────────────────────────────────────────────────────
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string>[];
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// ─── Pagination Query ─────────────────────────────────────────────────────────
export interface PaginationQuery {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// ─── Video Filter Query ───────────────────────────────────────────────────────
export interface VideoFilterQuery extends PaginationQuery {
  status?: VideoStatus;
  sensitivity?: SensitivityLabel;
  search?: string;
  dateFrom?: Date;
  dateTo?: Date;
  minDuration?: number;
  maxDuration?: number;
}

// ─── Socket Events ────────────────────────────────────────────────────────────
export enum SocketEvent {
  UPLOAD_PROGRESS = 'upload:progress',
  PROCESSING_STARTED = 'processing:started',
  PROCESSING_PROGRESS = 'processing:progress',
  PROCESSING_COMPLETED = 'processing:completed',
  PROCESSING_FAILED = 'processing:failed',
  VIDEO_READY = 'video:ready',
}

export interface ProcessingProgressPayload {
  videoId: string;
  stage: 'validation' | 'ffmpeg' | 'sensitivity' | 'finalizing';
  progress: number;
  message: string;
}

// ─── Storage Driver ───────────────────────────────────────────────────────────
export interface StoredFile {
  key: string;
  url: string;
  size: number;
  mimeType: string;
  bucket?: string;
}

export interface StorageDriver {
  store(filePath: string, key: string, mimeType: string): Promise<StoredFile>;
  delete(key: string): Promise<void>;
  getSignedUrl(key: string, expiresInSeconds: number): Promise<string>;
  getReadStream(key: string, range?: { start: number; end: number }): NodeJS.ReadableStream;
  exists(key: string): Promise<boolean>;
  getMetadata(key: string): Promise<{ size: number; mimeType: string }>;
}

// ─── Video Processing Job ─────────────────────────────────────────────────────
export interface VideoProcessingJob {
  videoId: string;
  userId: string;
  tenantId: string;
  filePath: string;
  storageKey: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
}

// ─── Sensitivity Result ───────────────────────────────────────────────────────
export interface SensitivityResult {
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

// ─── FFprobe Video Info ───────────────────────────────────────────────────────
export interface VideoProbeData {
  duration: number;
  width: number;
  height: number;
  frameRate: number;
  bitRate: number;
  codec: string;
  format: string;
  thumbnailPath?: string;
}
