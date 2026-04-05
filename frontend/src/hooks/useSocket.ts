import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAppDispatch, useAppSelector } from './useAppDispatch';
import {
  setProcessingStatus,
  clearProcessingStatus,
  updateVideo,
} from '../store/videoSlice';
import type {
  ProcessingProgressEvent,
  ProcessingCompletedEvent,
  ProcessingFailedEvent,
} from '../types';
import toast from 'react-hot-toast';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL as string ?? 'http://localhost:5000';

export function useSocket(): void {
  const dispatch = useAppDispatch();
  const { accessToken, isAuthenticated } = useAppSelector((s) => s.auth);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    const socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      // eslint-disable-next-line no-console
      console.info('[Socket] Connected:', socket.id);
    });

    socket.on('disconnect', (reason) => {
      // eslint-disable-next-line no-console
      console.info('[Socket] Disconnected:', reason);
    });

    socket.on('processing:progress', (data: ProcessingProgressEvent) => {
      dispatch(
        setProcessingStatus({
          videoId: data.videoId,
          stage: data.stage,
          progress: data.progress,
          message: data.message,
        }),
      );
    });

    socket.on('processing:completed', (data: ProcessingCompletedEvent) => {
      dispatch(updateVideo(data.video));
      dispatch(clearProcessingStatus(data.videoId));
      toast.success(`Video "${data.video.title}" is ready!`);
    });

    socket.on('processing:failed', (data: ProcessingFailedEvent) => {
      dispatch(clearProcessingStatus(data.videoId));
      toast.error(`Processing failed: ${data.error}`);
    });

    socket.on('connect_error', (err: Error) => {
      // eslint-disable-next-line no-console
      console.error('[Socket] Connection error:', err.message);
    });

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated, accessToken, dispatch]);
}
