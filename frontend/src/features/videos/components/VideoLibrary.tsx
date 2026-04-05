import { useState } from 'react';
import { motion } from 'framer-motion';
import { useVideos } from '../hooks/useVideos';
import { VideoCard } from './VideoCard';
import { VideoGridSkeleton } from '../../../components/ui/SkeletonLoader';
import { StaggerGrid } from '../../../components/ui/StaggerGrid';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { cn } from '../../../utils/cn';
import { staggerItem, transition } from '../../../lib/motion';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import type { SensitivityLabel, VideoStatus } from '../../../types';

const STATUS_OPTIONS = [
  { value: '',           label: 'All statuses' },
  { value: 'completed',  label: 'Ready' },
  { value: 'processing', label: 'Processing' },
  { value: 'pending',    label: 'Queued' },
  { value: 'failed',     label: 'Failed' },
];

const SENSITIVITY_OPTIONS = [
  { value: '',        label: 'All content' },
  { value: 'safe',    label: '✓ Safe' },
  { value: 'flagged', label: '⚠ Flagged' },
];

const SORT_OPTIONS = [
  { value: 'createdAt_desc', label: 'Newest first' },
  { value: 'createdAt_asc',  label: 'Oldest first' },
  { value: 'title_asc',      label: 'Title A–Z' },
  { value: 'fileSize_desc',  label: 'Largest first' },
  { value: 'viewCount_desc', label: 'Most viewed' },
];

export function VideoLibrary() {
  const { videos, meta, filters, isLoading, deleteVideo, applyFilters } = useVideos();
  const [searchInput, setSearchInput] = useState(filters.search ?? '');
  const reduced = useReducedMotion();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    applyFilters({ search: searchInput });
  };

  const handleSort = (v: string) => {
    const [sortBy, sortOrder] = v.split('_');
    applyFilters({ sortBy, sortOrder: sortOrder as 'asc' | 'desc' });
  };

  return (
    <motion.div
      initial={!reduced ? { opacity: 0, y: 12 } : undefined}
      animate={{ opacity: 1, y: 0 }}
      transition={transition.page}
      className="p-6"
    >
      {/* Header */}
      <motion.div variants={staggerItem} className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">My Videos</h1>
          {meta && (
            <motion.p
              key={meta.total}
              initial={!reduced ? { opacity: 0 } : undefined}
              animate={{ opacity: 1 }}
              className="text-slate-400 text-sm mt-1"
            >
              {meta.total} video{meta.total !== 1 ? 's' : ''}
            </motion.p>
          )}
        </div>
      </motion.div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-64">
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search videos..."
            className="flex-1 px-4 py-2 rounded-xl bg-surface-tertiary border border-slate-600 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors"
          />
          <motion.button
            type="submit"
            whileTap={!reduced ? { scale: 0.97 } : undefined}
            className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-medium transition-colors"
          >
            Search
          </motion.button>
        </form>

        <CustomSelect
          value={filters.status ?? ''}
          options={STATUS_OPTIONS}
          onChange={(v) => applyFilters({ status: (v as VideoStatus) || undefined })}
        />

        <CustomSelect
          value={filters.sensitivity ?? ''}
          options={SENSITIVITY_OPTIONS}
          onChange={(v) => applyFilters({ sensitivity: (v as SensitivityLabel) || undefined })}
        />

        <CustomSelect
          value={`${filters.sortBy}_${filters.sortOrder}`}
          options={SORT_OPTIONS}
          onChange={handleSort}
        />
      </div>

      {/* Grid */}
      {isLoading ? (
        <VideoGridSkeleton count={8} />
      ) : videos.length === 0 ? (
        <motion.div
          initial={!reduced ? { opacity: 0, scale: 0.98 } : undefined}
          animate={{ opacity: 1, scale: 1 }}
          transition={transition.normal}
          className="text-center py-24"
        >
          <div className="w-16 h-16 rounded-2xl bg-surface-tertiary flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
            </svg>
          </div>
          <p className="text-white font-medium">No videos found</p>
          <p className="text-slate-400 text-sm mt-1">Upload a video to get started</p>
        </motion.div>
      ) : (
        <StaggerGrid>
          {videos.map((video) => (
            <VideoCard key={video._id} video={video} onDelete={deleteVideo} />
          ))}
        </StaggerGrid>
      )}

      {/* Pagination */}
      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-8">
          <motion.button
            whileTap={!reduced ? { scale: 0.97 } : undefined}
            disabled={!meta.hasPrev}
            onClick={() => applyFilters({ page: (filters.page ?? 1) - 1 })}
            className={cn(
              'px-4 py-2 rounded-xl text-sm font-medium transition-colors',
              meta.hasPrev
                ? 'bg-surface-tertiary text-white hover:bg-slate-600'
                : 'bg-surface-tertiary text-slate-600 cursor-not-allowed',
            )}
          >
            ← Previous
          </motion.button>
          <span className="text-slate-400 text-sm px-3">
            {meta.page} / {meta.totalPages}
          </span>
          <motion.button
            whileTap={!reduced ? { scale: 0.97 } : undefined}
            disabled={!meta.hasNext}
            onClick={() => applyFilters({ page: (filters.page ?? 1) + 1 })}
            className={cn(
              'px-4 py-2 rounded-xl text-sm font-medium transition-colors',
              meta.hasNext
                ? 'bg-surface-tertiary text-white hover:bg-slate-600'
                : 'bg-surface-tertiary text-slate-600 cursor-not-allowed',
            )}
          >
            Next →
          </motion.button>
        </div>
      )}
    </motion.div>
  );
}
