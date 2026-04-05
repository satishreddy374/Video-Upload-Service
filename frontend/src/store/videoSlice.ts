import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { Video, PaginationMeta, VideoFilters } from '../types';

interface VideoProcessingState {
  [videoId: string]: {
    stage: string;
    progress: number;
    message: string;
  };
}

interface VideoState {
  videos: Video[];
  selectedVideo: Video | null;
  meta: PaginationMeta | null;
  filters: VideoFilters;
  processingStatus: VideoProcessingState;
  isLoading: boolean;
  isUploading: boolean;
  uploadProgress: number;
}

const initialState: VideoState = {
  videos: [],
  selectedVideo: null,
  meta: null,
  filters: { page: 1, limit: 12, sortBy: 'createdAt', sortOrder: 'desc' },
  processingStatus: {},
  isLoading: false,
  isUploading: false,
  uploadProgress: 0,
};

const videoSlice = createSlice({
  name: 'videos',
  initialState,
  reducers: {
    setVideos(state, action: PayloadAction<{ videos: Video[]; meta: PaginationMeta }>) {
      state.videos = action.payload.videos;
      state.meta = action.payload.meta;
    },
    addVideo(state, action: PayloadAction<Video>) {
      state.videos.unshift(action.payload);
    },
    updateVideo(state, action: PayloadAction<Video>) {
      const idx = state.videos.findIndex((v) => v._id === action.payload._id);
      if (idx !== -1) state.videos[idx] = action.payload;
      if (state.selectedVideo?._id === action.payload._id) {
        state.selectedVideo = action.payload;
      }
    },
    removeVideo(state, action: PayloadAction<string>) {
      state.videos = state.videos.filter((v) => v._id !== action.payload);
      if (state.selectedVideo?._id === action.payload) state.selectedVideo = null;
    },
    setSelectedVideo(state, action: PayloadAction<Video | null>) {
      state.selectedVideo = action.payload;
    },
    setFilters(state, action: PayloadAction<Partial<VideoFilters>>) {
      state.filters = { ...state.filters, ...action.payload };
    },
    setProcessingStatus(
      state,
      action: PayloadAction<{ videoId: string; stage: string; progress: number; message: string }>,
    ) {
      const { videoId, stage, progress, message } = action.payload;
      state.processingStatus[videoId] = { stage, progress, message };
    },
    clearProcessingStatus(state, action: PayloadAction<string>) {
      delete state.processingStatus[action.payload];
    },
    setLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload;
    },
    setUploading(state, action: PayloadAction<boolean>) {
      state.isUploading = action.payload;
    },
    setUploadProgress(state, action: PayloadAction<number>) {
      state.uploadProgress = action.payload;
    },
  },
});

export const {
  setVideos,
  addVideo,
  updateVideo,
  removeVideo,
  setSelectedVideo,
  setFilters,
  setProcessingStatus,
  clearProcessingStatus,
  setLoading,
  setUploading,
  setUploadProgress,
} = videoSlice.actions;

export default videoSlice.reducer;
