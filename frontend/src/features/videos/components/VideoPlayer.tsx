import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { videoService } from '../services/videoService';
import { Spinner } from '../../../components/ui/Spinner';
import { Badge } from '../../../components/ui/Badge';
import { formatFileSize, formatDuration, formatDateTime, formatResolution } from '../../../utils/format';
import { store } from '../../../store';
import { transition, scaleIn, staggerContainer, staggerItem } from '../../../lib/motion';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import type { Video } from '../../../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:5000/api/v1';

export function VideoPlayer() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [video, setVideo] = useState<Video | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const blobRef = useRef<string | null>(null);

  // Fetch video metadata
  useEffect(() => {
    if (!id) return;
    setIsLoading(true);
    videoService
      .getById(id)
      .then(setVideo)
      .catch((err: Error) => setStreamError(err.message))
      .finally(() => setIsLoading(false));
  }, [id]);

  // Create authenticated Blob URL for the video stream
  const loadStream = useCallback(async (videoId: string, _mimeType?: string) => {
    setStreamError(null);
    setIsBuffering(true);
    try {
      const streamUrl = `${API_BASE}/stream/${videoId}`;
      const token = store.getState().auth.accessToken;
      const response = await fetch(streamUrl, {
        headers: { Authorization: `Bearer ${token ?? ''}` },
      });
      if (!response.ok) throw new Error(`Stream responded with ${response.status}`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      blobRef.current = url;
      setBlobUrl(url);
    } catch (err) {
      setStreamError(`Failed to load video stream: ${(err as Error).message}`);
    } finally {
      setIsBuffering(false);
    }
  }, []);

  useEffect(() => {
    if (video?.status === 'completed' && id) {
      void loadStream(id, video.mimeType);
    }
    return () => {
      if (blobRef.current) {
        URL.revokeObjectURL(blobRef.current);
        blobRef.current = null;
      }
    };
  }, [video, id, loadStream]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-surface">
        <motion.div
          initial={!reduced ? { opacity: 0, scale: 0.9 } : undefined}
          animate={{ opacity: 1, scale: 1 }}
          transition={transition.normal}
          className="flex flex-col items-center gap-3"
        >
          <Spinner size="lg" />
          <p className="text-slate-400 text-sm">Loading video...</p>
        </motion.div>
      </div>
    );
  }

  if (!video) {
    return (
      <motion.div
        initial={!reduced ? { opacity: 0 } : undefined}
        animate={{ opacity: 1 }}
        className="flex items-center justify-center min-h-screen bg-surface"
      >
        <div className="text-center">
          <p className="text-red-400 mb-4">Video not found</p>
          <button onClick={() => navigate('/videos')} className="text-brand-400 hover:underline">
            Back to library
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={!reduced ? { opacity: 0 } : undefined}
      animate={{ opacity: 1 }}
      transition={transition.page}
      className="min-h-screen bg-surface"
    >
      <div className="max-w-5xl mx-auto p-6">
        {/* Back button */}
        <motion.button
          initial={!reduced ? { opacity: 0, x: -8 } : undefined}
          animate={{ opacity: 1, x: 0 }}
          transition={{ ...transition.normal, delay: 0.05 }}
          whileHover={!reduced ? { x: -3 } : undefined}
          whileTap={!reduced ? { scale: 0.97 } : undefined}
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors mb-4 text-sm"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </motion.button>

        {/* Video player */}
        <motion.div
          initial={!reduced ? { opacity: 0, y: 16 } : undefined}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...transition.page, delay: 0.1 }}
          className="bg-black rounded-2xl overflow-hidden aspect-video mb-6 relative"
        >
          <AnimatePresence mode="wait">
            {streamError ? (
              <motion.div
                key="error"
                variants={scaleIn}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="absolute inset-0 flex flex-col items-center justify-center gap-3"
              >
                <motion.div
                  animate={!reduced ? { rotate: [0, -5, 5, 0] } : undefined}
                  transition={{ duration: 0.5, delay: 0.2 }}
                >
                  <svg className="w-10 h-10 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                      d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  </svg>
                </motion.div>
                <p className="text-red-400 text-sm">{streamError}</p>
                <motion.button
                  whileHover={!reduced ? { scale: 1.04 } : undefined}
                  whileTap={!reduced ? { scale: 0.97 } : undefined}
                  onClick={() => id && void loadStream(id, video.mimeType)}
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm rounded-xl transition-colors"
                >
                  Retry
                </motion.button>
              </motion.div>
            ) : !blobUrl ? (
              <motion.div
                key="loading"
                initial={!reduced ? { opacity: 0 } : undefined}
                animate={{ opacity: 1 }}
                exit={!reduced ? { opacity: 0 } : undefined}
                className="absolute inset-0 flex flex-col items-center justify-center gap-3"
              >
                {/* Animated buffering rings */}
                <div className="relative w-16 h-16">
                  <motion.div
                    animate={!reduced ? { rotate: 360 } : undefined}
                    transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-0 rounded-full border-2 border-transparent border-t-brand-500"
                  />
                  <motion.div
                    animate={!reduced ? { rotate: -360 } : undefined}
                    transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-2 rounded-full border-2 border-transparent border-t-brand-400/60"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <svg className="w-6 h-6 text-white/40" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                </div>
                <p className="text-slate-400 text-sm">Loading video...</p>
              </motion.div>
            ) : (
              <motion.div
                key="video"
                initial={!reduced ? { opacity: 0 } : undefined}
                animate={{ opacity: 1 }}
                transition={transition.normal}
                className="absolute inset-0"
              >
                <video
                  ref={videoRef}
                  key={blobUrl}
                  src={blobUrl}
                  controls
                  autoPlay={false}
                  className="w-full h-full"
                  preload="metadata"
                  onWaiting={() => setIsBuffering(true)}
                  onPlaying={() => setIsBuffering(false)}
                  onCanPlay={() => setIsBuffering(false)}
                  onError={(e) => {
                    const el = e.currentTarget as HTMLVideoElement;
                    setStreamError(`Playback error (code ${el.error?.code ?? 'unknown'}): ${el.error?.message ?? 'unknown error'}`);
                  }}
                />

                {/* Buffering overlay */}
                <AnimatePresence>
                  {isBuffering && (
                    <motion.div
                      key="buffering"
                      initial={!reduced ? { opacity: 0 } : undefined}
                      animate={{ opacity: 1 }}
                      exit={!reduced ? { opacity: 0 } : undefined}
                      transition={{ duration: 0.2 }}
                      className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none"
                    >
                      <motion.div
                        animate={!reduced ? { rotate: 360 } : undefined}
                        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                        className="w-10 h-10 rounded-full border-2 border-transparent border-t-white/80"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Video info */}
        <motion.div
          variants={!reduced ? staggerContainer : undefined}
          initial={!reduced ? 'hidden' : undefined}
          animate="visible"
          className="bg-surface-secondary rounded-2xl p-6 border border-slate-700"
        >
          <motion.div
            variants={!reduced ? staggerItem : undefined}
            className="flex items-start justify-between gap-4 mb-4"
          >
            <div>
              <h1 className="text-xl font-bold text-white mb-1">{video.title}</h1>
              {video.description && (
                <p className="text-slate-400 text-sm">{video.description}</p>
              )}
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {video.sensitivity?.label && video.sensitivity.label !== 'unanalyzed' && (
                <Badge variant={video.sensitivity.label === 'safe' ? 'success' : 'danger'}>
                  {video.sensitivity.label === 'safe' ? '✓ Safe' : '⚠ Flagged'}
                </Badge>
              )}
            </div>
          </motion.div>

          {/* Metadata grid */}
          <motion.div
            variants={!reduced ? staggerItem : undefined}
            className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-700"
          >
            {video.probe && (
              <>
                {[
                  { label: 'Duration', value: formatDuration(video.probe.duration) },
                  { label: 'Resolution', value: formatResolution(video.probe.width, video.probe.height) },
                  { label: 'Codec', value: video.probe.codec.toUpperCase() },
                  { label: 'Frame rate', value: `${video.probe.frameRate} fps` },
                ].map(({ label, value }) => (
                  <motion.div key={label} variants={!reduced ? staggerItem : undefined}>
                    <p className="text-xs text-slate-500 mb-0.5">{label}</p>
                    <p className="text-sm font-medium text-white">{value}</p>
                  </motion.div>
                ))}
              </>
            )}
            {[
              { label: 'File size', value: formatFileSize(video.fileSize) },
              { label: 'Views', value: String(video.viewCount) },
              { label: 'Uploaded', value: formatDateTime(video.createdAt) },
              ...(video.sensitivity
                ? [{ label: 'AI Confidence', value: `${(video.sensitivity.confidence * 100).toFixed(1)}%` }]
                : []),
            ].map(({ label, value }) => (
              <motion.div key={label} variants={!reduced ? staggerItem : undefined}>
                <p className="text-xs text-slate-500 mb-0.5">{label}</p>
                <p className="text-sm font-medium text-white">{value}</p>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  );
}
