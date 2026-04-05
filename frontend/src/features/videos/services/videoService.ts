import { apiClient } from '../../../services/apiClient';
import type { ApiResponse, Video, VideoFilters, VideoStats, PaginationMeta } from '../../../types';

interface UploadVideoDto {
  title: string;
  description?: string;
  file: File;
  onUploadProgress?: (percent: number) => void;
}

export const videoService = {
  async upload(dto: UploadVideoDto): Promise<Video> {
    const formData = new FormData();
    formData.append('video', dto.file);
    formData.append('title', dto.title);
    if (dto.description) formData.append('description', dto.description);

    const { data } = await apiClient.post<ApiResponse<Video>>('/videos', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (event) => {
        if (event.total) {
          const percent = Math.round((event.loaded * 100) / event.total);
          dto.onUploadProgress?.(percent);
        }
      },
    });

    if (!data.data) throw new Error('Invalid upload response');
    return data.data;
  },

  async list(filters: VideoFilters = {}): Promise<{ videos: Video[]; meta: PaginationMeta }> {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== undefined && v !== ''),
    );

    const { data } = await apiClient.get<ApiResponse<Video[]>>('/videos', { params });

    return {
      videos: data.data ?? [],
      meta: data.meta ?? { page: 1, limit: 12, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
    };
  },

  async getById(id: string): Promise<Video> {
    const { data } = await apiClient.get<ApiResponse<Video>>(`/videos/${id}`);
    if (!data.data) throw new Error('Video not found');
    return data.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/videos/${id}`);
  },

  async getStats(): Promise<VideoStats> {
    const { data } = await apiClient.get<ApiResponse<VideoStats>>('/videos/stats');
    if (!data.data) throw new Error('Stats not available');
    return data.data;
  },

  getStreamUrl(videoId: string): string {
    return `${apiClient.defaults.baseURL?.replace('/api/v1', '')}/api/v1/stream/${videoId}`;
  },

  getThumbnailUrl(videoId: string): string {
    return `${apiClient.defaults.baseURL?.replace('/api/v1', '')}/api/v1/stream/${videoId}/thumbnail`;
  },
};
