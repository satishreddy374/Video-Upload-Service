import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import type { Video } from '../../../types';
import { Badge } from '../../../components/ui/Badge';
import { AnimatedProgressBar } from '../../../components/ui/AnimatedProgressBar';
import { ProcessingPulse } from '../../../components/ui/ProcessingPulse';
import { AuthImage } from '../../../components/ui/AuthImage';
import { cn } from '../../../utils/cn';
import { formatFileSize, formatDuration, formatRelativeTime, formatResolution } from '../../../utils/format';
import { useAppSelector } from '../../../hooks/useAppDispatch';
import { staggerItem, scaleIn, transition } from '../../../lib/motion';
import { useReducedMotion } from '../../../hooks/useReducedMotion';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:5000/api/v1';

interface VideoCardProps {
  video: Video;
  onDelete?: (id: string) => void;
}

function StatusBadge({ status }: { status: Video['status'] }) {
  const map = {
    uploading:  { variant: 'info',    label: 'Uploading' },
    pending:    { variant: 'neutral', label: 'Queued' },
    processing: { variant: 'warning', label: 'Processing' },
    completed:  { variant: 'success', label: 'Ready' },
    failed:     { variant: 'danger',  label: 'Failed' },
  } as const;
  const { variant, label } = map[status] ?? { variant: 'neutral', label: status };
  return <Badge variant={variant}>{label}</Badge>;
}

function ThumbnailPlaceholder({ title }: { title: string }) {
  const gradients = [
    'from-blue-900 via-blue-800 to-indigo-900',
    'from-purple-900 via-purple-800 to-violet-900',
    'from-emerald-900 via-emerald-800 to-teal-900',
    'from-rose-900 via-rose-800 to-pink-900',
    'from-amber-900 via-amber-800 to-orange-900',
    'from-cyan-900 via-cyan-800 to-sky-900',
  ];
  const gradient = gradients[title.charCodeAt(0) % gradients.length];

  return (
    <div className={`absolute inset-0 bg-gradient-to-br ${gradient} flex items-center justify-center`}>
      <div className="text-center px-4">
        <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center mx-auto mb-3">
          <svg className="w-7 h-7 text-white/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M15 10l4.553-2.069A1 1 0 0121 8.845v6.31a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        </div>
        <p className="text-white/50 text-xs font-medium line-clamp-2 max-w-[120px] mx-auto">{title}</p>
      </div>
    </div>
  );
}

export function VideoCard({ video, onDelete }: VideoCardProps) {
  const navigate = useNavigate();
  const processingStatus = useAppSelector((s) => s.videos.processingStatus[video._id]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const reduced = useReducedMotion();

  const thumbnailUrl = video.thumbnailKey
    ? `${API_BASE}/stream/${video._id}/thumbnail`
    : null;

  const isPlayable = video.status === 'completed';

  const handleClick = () => {
    if (isPlayable) navigate(`/videos/${video._id}`);
  };

  return (
    <motion.div
      variants={staggerItem}
      layout
      whileHover={!reduced ? { y: -3, boxShadow: '0 16px 48px rgba(0,0,0,0.5)' } : undefined}
      transition={transition.snappy}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className="bg-surface-secondary rounded-2xl overflow-hidden border border-slate-700/60 hover:border-slate-500/80 transition-colors duration-200 flex flex-col"
      style={{ willChange: 'transform, box-shadow' }}
    >
      {/* ── Thumbnail ─────────────────────────────────────────────────────── */}
      <div
        className={cn(
          'relative aspect-video bg-surface-tertiary overflow-hidden flex-shrink-0',
          isPlayable && 'cursor-pointer',
        )}
        onClick={handleClick}
      >
        {thumbnailUrl ? (
          <>
            <AuthImage
              src={thumbnailUrl}
              alt={video.title}
              className={cn(
                'absolute inset-0 w-full h-full object-cover',
                'transition-transform duration-500 ease-out',
                isHovered && !reduced && 'scale-105',
              )}
              fallback={<ThumbnailPlaceholder title={video.title} />}
            />
            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 to-transparent" />
          </>
        ) : (
          <ThumbnailPlaceholder title={video.title} />
        )}

        {/* Play button — fades in on hover */}
        {isPlayable && (
          <AnimatePresence>
            {isHovered && (
              <motion.div
                key="play"
                initial={!reduced ? { opacity: 0, scale: 0.8 } : undefined}
                animate={{ opacity: 1, scale: 1 }}
                exit={!reduced ? { opacity: 0, scale: 0.8 } : undefined}
                transition={transition.fast}
                className="absolute inset-0 flex items-center justify-center"
              >
                <div className="w-14 h-14 rounded-full bg-white/90 shadow-2xl flex items-center justify-center backdrop-blur-sm">
                  <svg className="w-6 h-6 text-slate-900 ml-1" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* Duration */}
        {video.probe && (
          <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs font-medium px-1.5 py-0.5 rounded-md backdrop-blur-sm">
            {formatDuration(video.probe.duration)}
          </div>
        )}

        {/* Flagged ribbon */}
        {video.sensitivity?.label === 'flagged' && (
          <motion.div
            initial={!reduced ? { opacity: 0, x: -6 } : undefined}
            animate={{ opacity: 1, x: 0 }}
            transition={transition.normal}
            className="absolute top-2 left-2 bg-red-600/90 text-white text-xs font-semibold px-2 py-0.5 rounded-md backdrop-blur-sm flex items-center gap-1"
          >
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            Flagged
          </motion.div>
        )}

        {/* Processing progress overlay */}
        {processingStatus && (
          <div className="absolute bottom-0 inset-x-0 px-3 pb-2.5 pt-6 bg-gradient-to-t from-black/90 to-transparent">
            <AnimatedProgressBar
              value={processingStatus.progress}
              showPercent={false}
              color="blue"
              className="mb-1"
            />
            <p className="text-white/70 text-xs truncate">{processingStatus.message}</p>
          </div>
        )}
      </div>

      {/* ── Body ────────────────────────────────────────────────────────────── */}
      <div className="p-3 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3
            className={cn(
              'font-semibold text-white text-sm leading-snug line-clamp-2 flex-1',
              isPlayable && 'cursor-pointer hover:text-brand-400 transition-colors',
            )}
            onClick={handleClick}
            title={video.title}
          >
            {video.title}
          </h3>
          {onDelete && (
            <motion.button
              whileTap={!reduced ? { scale: 0.9 } : undefined}
              onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(true); }}
              className="text-slate-600 hover:text-red-400 transition-colors flex-shrink-0 mt-0.5 p-0.5 rounded"
              title="Delete video"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </motion.button>
          )}
        </div>

        {/* Processing pulse or status badges */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {processingStatus ? (
            <ProcessingPulse
              label="Processing"
              stage={processingStatus.stage}
              progress={processingStatus.progress}
            />
          ) : (
            <>
              <StatusBadge status={video.status} />
              {video.sensitivity?.label && video.sensitivity.label !== 'unanalyzed' && (
                <Badge variant={video.sensitivity.label === 'safe' ? 'success' : 'danger'}>
                  {video.sensitivity.label === 'safe' ? '✓ Safe' : '⚠ Flagged'}
                </Badge>
              )}
            </>
          )}
        </div>

        {/* Meta row */}
        <div className="flex items-center justify-between text-xs text-slate-500 mt-auto pt-1.5 border-t border-slate-700/50">
          <span>{formatFileSize(video.fileSize)}</span>
          {video.probe && (
            <span className="text-slate-600">{formatResolution(video.probe.width, video.probe.height)}</span>
          )}
          <span>{formatRelativeTime(video.createdAt)}</span>
        </div>
      </div>

      {/* ── Delete confirm ───────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <motion.div
            key="delete"
            variants={scaleIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="border-t border-slate-700 p-3 bg-red-950/40"
          >
            <p className="text-sm text-red-300 mb-2">Delete permanently?</p>
            <div className="flex gap-2">
              <motion.button
                whileTap={!reduced ? { scale: 0.97 } : undefined}
                onClick={() => { onDelete?.(video._id); setShowDeleteConfirm(false); }}
                className="flex-1 py-1.5 bg-red-600 hover:bg-red-700 text-white text-sm rounded-lg transition-colors font-medium"
              >
                Delete
              </motion.button>
              <motion.button
                whileTap={!reduced ? { scale: 0.97 } : undefined}
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-1.5 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg transition-colors"
              >
                Cancel
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
