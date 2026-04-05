// ─── User & Auth ──────────────────────────────────────────────────────────────
export type UserRole = 'viewer' | 'editor' | 'admin';

export interface User {
  _id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  tenantId: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  user: User;
}

// ─── Video ────────────────────────────────────────────────────────────────────
export type VideoStatus = 'uploading' | 'pending' | 'processing' | 'completed' | 'failed';
export type SensitivityLabel = 'safe' | 'flagged' | 'unanalyzed';

export interface SensitivityResult {
  label: SensitivityLabel;
  confidence: number;
  processingDurationMs: number;
  analyzedAt: string;
  metadata: {
    framesAnalyzed: number;
    flaggedSegments: Array<{ startTime: number; endTime: number; reason: string }>;
    modelVersion: string;
  };
}

export interface VideoProbe {
  duration: number;
  width: number;
  height: number;
  frameRate: number;
  bitRate: number;
  codec: string;
  format: string;
}

export interface Video {
  _id: string;
  userId: string;
  tenantId: string;
  title: string;
  description?: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  storageKey: string;
  thumbnailKey?: string;
  status: VideoStatus;
  sensitivity: SensitivityResult | null;
  probe: VideoProbe | null;
  processingError?: string;
  processingStartedAt?: string;
  processingCompletedAt?: string;
  tags: string[];
  viewCount: number;
  createdAt: string;
  updatedAt: string;
}

// ─── API ──────────────────────────────────────────────────────────────────────
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: Array<{ field: string; message: string }>;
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

// ─── Video Filters ────────────────────────────────────────────────────────────
export interface VideoFilters {
  page?: number;
  limit?: number;
  status?: VideoStatus;
  sensitivity?: SensitivityLabel;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  dateFrom?: string;
  dateTo?: string;
}

// ─── Socket Events ────────────────────────────────────────────────────────────
export interface ProcessingProgressEvent {
  videoId: string;
  stage: 'validation' | 'ffmpeg' | 'sensitivity' | 'finalizing';
  progress: number;
  message: string;
}

export interface ProcessingCompletedEvent {
  videoId: string;
  video: Video;
}

export interface ProcessingFailedEvent {
  videoId: string;
  error: string;
}

// ─── Video Stats ──────────────────────────────────────────────────────────────
export interface VideoStats {
  total: number;
  byStatus: Record<string, number>;
  bySensitivity: Record<string, number>;
}
