import { Request, Response } from 'express';
import { StreamingService } from '../services/StreamingService';
import { VideoRepository } from '../repositories/VideoRepository';
import { asyncHandler } from '../utils/asyncHandler';
import { AuthenticatedRequest } from '../types';

const streamingService = new StreamingService(new VideoRepository());

export const StreamController = {
  stream: asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params;

    await streamingService.streamVideo(
      id,
      authReq.user.id,
      authReq.user.tenantId,
      req,
      res,
    );
  }),

  thumbnail: asyncHandler(async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = req.params;

    await streamingService.getThumbnail(
      id,
      authReq.user.id,
      authReq.user.tenantId,
      res,
    );
  }),
};
