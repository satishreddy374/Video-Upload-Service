import { Types, FilterQuery } from 'mongoose';
import { Video, IVideo } from '../models/Video';
import { VideoStatus, SensitivityLabel, VideoFilterQuery, PaginationMeta } from '../types';

export interface VideoListResult {
  videos: IVideo[];
  total: number;
}

export class VideoRepository {
  async findById(id: string): Promise<IVideo | null> {
    return Video.findById(id).exec();
  }

  async findByIdAndTenant(id: string, tenantId: string): Promise<IVideo | null> {
    return Video.findOne({ _id: id, tenantId }).exec();
  }

  async findByIdUserAndTenant(
    id: string,
    userId: string,
    tenantId: string,
  ): Promise<IVideo | null> {
    return Video.findOne({ _id: id, userId, tenantId }).exec();
  }

  async create(data: {
    userId: Types.ObjectId;
    tenantId: string;
    title: string;
    description?: string;
    originalName: string;
    mimeType: string;
    fileSize: number;
    storageKey: string;
  }): Promise<IVideo> {
    const video = new Video({ ...data, status: VideoStatus.PENDING });
    return video.save();
  }

  async findWithFilters(
    userId: string,
    tenantId: string,
    filters: VideoFilterQuery,
  ): Promise<VideoListResult> {
    const { page, limit, sortBy = 'createdAt', sortOrder = 'desc', status, sensitivity, search, dateFrom, dateTo } = filters;

    const query: FilterQuery<IVideo> = { userId, tenantId };

    if (status) query.status = status;
    if (sensitivity) query['sensitivity.label'] = sensitivity;
    if (dateFrom || dateTo) {
      query.createdAt = {};
      if (dateFrom) query.createdAt.$gte = dateFrom;
      if (dateTo) query.createdAt.$lte = dateTo;
    }
    if (search) {
      query.$text = { $search: search };
    }

    const skip = (page - 1) * limit;
    const sortField = sortBy as string;
    const sortDirection = sortOrder === 'desc' ? -1 : 1;

    const [videos, total] = await Promise.all([
      Video.find(query)
        .sort({ [sortField]: sortDirection })
        .skip(skip)
        .limit(limit)
        .exec(),
      Video.countDocuments(query).exec(),
    ]);

    return { videos, total };
  }

  async updateStatus(
    videoId: string,
    status: VideoStatus,
    additionalFields?: Partial<IVideo>,
  ): Promise<IVideo | null> {
    return Video.findByIdAndUpdate(
      videoId,
      { status, ...additionalFields },
      { new: true },
    ).exec();
  }

  async setProcessingStarted(videoId: string): Promise<void> {
    await Video.findByIdAndUpdate(videoId, {
      status: VideoStatus.PROCESSING,
      processingStartedAt: new Date(),
    }).exec();
  }

  async setProcessingCompleted(
    videoId: string,
    data: {
      probe: IVideo['probe'];
      sensitivity: IVideo['sensitivity'];
      thumbnailKey?: string;
    },
  ): Promise<IVideo | null> {
    return Video.findByIdAndUpdate(
      videoId,
      {
        status: VideoStatus.COMPLETED,
        processingCompletedAt: new Date(),
        ...data,
      },
      { new: true },
    ).exec();
  }

  async setProcessingFailed(videoId: string, error: string): Promise<void> {
    await Video.findByIdAndUpdate(videoId, {
      status: VideoStatus.FAILED,
      processingError: error,
      processingCompletedAt: new Date(),
    }).exec();
  }

  async incrementViewCount(videoId: string): Promise<void> {
    await Video.findByIdAndUpdate(videoId, { $inc: { viewCount: 1 } }).exec();
  }

  async delete(videoId: string): Promise<void> {
    await Video.findByIdAndDelete(videoId).exec();
  }

  async countByUserAndStatus(userId: string, tenantId: string): Promise<Record<string, number>> {
    const result = await Video.aggregate([
      { $match: { userId: new Types.ObjectId(userId), tenantId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]).exec();

    return result.reduce(
      (acc: Record<string, number>, item: { _id: string; count: number }) => {
        acc[item._id] = item.count;
        return acc;
      },
      {},
    );
  }
}
