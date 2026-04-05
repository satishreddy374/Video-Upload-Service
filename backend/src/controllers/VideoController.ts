import { Request, Response } from 'express';
import { VideoService } from '../services/VideoService';
import { VideoRepository } from '../repositories/VideoRepository';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { AuthenticatedRequest, VideoFilterQuery } from '../types';
import { ApiError } from '../utils/ApiError';

const videoService = new VideoService(new VideoRepository());

export const VideoController = {
  upload: asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;

    if (!req.file) {
      throw ApiError.badRequest('No video file provided');
    }

    const { title, description } = req.body as { title: string; description?: string };

    const video = await videoService.uploadVideo({
      userId: authReq.user.id,
      tenantId: authReq.user.tenantId,
      title,
      description,
      file: req.file,
    });

    return sendCreated(res, video, 'Video uploaded successfully. Processing has been queued.');
  }),

  list: asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const query = req.query as Record<string, string>;

    const filters: VideoFilterQuery = {
      page: parseInt(query.page ?? '1', 10),
      limit: parseInt(query.limit ?? '12', 10),
      sortBy: query.sortBy ?? 'createdAt',
      sortOrder: (query.sortOrder as 'asc' | 'desc') ?? 'desc',
      status: query.status as VideoFilterQuery['status'],
      sensitivity: query.sensitivity as VideoFilterQuery['sensitivity'],
      search: query.search,
      dateFrom: query.dateFrom ? new Date(query.dateFrom) : undefined,
      dateTo: query.dateTo ? new Date(query.dateTo) : undefined,
    };

    const { videos, meta } = await videoService.listVideos(
      authReq.user.id,
      authReq.user.tenantId,
      filters,
    );

    return sendSuccess(res, videos, 'Videos retrieved', 200, meta);
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params;

    const video = await videoService.getVideo(id, authReq.user.id, authReq.user.tenantId);
    return sendSuccess(res, video, 'Video retrieved');
  }),

  delete: asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params;

    await videoService.deleteVideo(id, authReq.user.id, authReq.user.tenantId);
    return sendNoContent(res);
  }),

  stats: asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;

    const stats = await videoService.getVideoStats(authReq.user.id, authReq.user.tenantId);
    return sendSuccess(res, stats, 'Video statistics');
  }),
};
