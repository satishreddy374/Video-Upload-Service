import { useCallback, useEffect } from 'react';
import { videoService } from '../services/videoService';
import { useAppDispatch, useAppSelector } from '../../../hooks/useAppDispatch';
import {
  setVideos,
  addVideo,
  removeVideo,
  setLoading,
  setUploading,
  setUploadProgress,
  setFilters,
} from '../../../store/videoSlice';
import type { VideoFilters } from '../../../types';
import toast from 'react-hot-toast';

export function useVideos() {
  const dispatch = useAppDispatch();
  const { videos, meta, filters, isLoading, isUploading, uploadProgress, processingStatus } =
    useAppSelector((s) => s.videos);

  const fetchVideos = useCallback(
    async (overrideFilters?: Partial<VideoFilters>) => {
      const mergedFilters = { ...filters, ...overrideFilters };
      dispatch(setLoading(true));
      try {
        const result = await videoService.list(mergedFilters);
        dispatch(setVideos(result));
      } catch {
        toast.error('Failed to load videos');
      } finally {
        dispatch(setLoading(false));
      }
    },
    [dispatch, filters],
  );

  useEffect(() => {
    void fetchVideos();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const uploadVideo = useCallback(
    async (file: File, title: string, description?: string) => {
      dispatch(setUploading(true));
      dispatch(setUploadProgress(0));

      try {
        const video = await videoService.upload({
          file,
          title,
          description,
          onUploadProgress: (percent) => dispatch(setUploadProgress(percent)),
        });

        dispatch(addVideo(video));
        toast.success('Upload complete! Processing has started.');
        return video;
      } catch (err) {
        toast.error('Upload failed. Please try again.');
        throw err;
      } finally {
        dispatch(setUploading(false));
        dispatch(setUploadProgress(0));
      }
    },
    [dispatch],
  );

  const deleteVideo = useCallback(
    async (videoId: string) => {
      try {
        await videoService.delete(videoId);
        dispatch(removeVideo(videoId));
        toast.success('Video deleted');
      } catch {
        toast.error('Failed to delete video');
      }
    },
    [dispatch],
  );

  const applyFilters = useCallback(
    (newFilters: Partial<VideoFilters>) => {
      dispatch(setFilters({ ...newFilters, page: 1 }));
    },
    [dispatch],
  );

  return {
    videos,
    meta,
    filters,
    isLoading,
    isUploading,
    uploadProgress,
    processingStatus,
    fetchVideos,
    uploadVideo,
    deleteVideo,
    applyFilters,
  };
}
