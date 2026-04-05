import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { canUpload } from '../../../utils/rbac';
import { motion } from 'framer-motion';
import { useAppSelector } from '../../../hooks/useAppDispatch';
import { useVideos } from '../../videos/hooks/useVideos';
import { VideoCard } from '../../videos/components/VideoCard';
import { StatCardSkeleton, VideoCardSkeleton } from '../../../components/ui/SkeletonLoader';
import { StaggerGrid } from '../../../components/ui/StaggerGrid';
import { staggerContainer, staggerItem, transition } from '../../../lib/motion';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { videoService } from '../../videos/services/videoService';
import type { VideoStats } from '../../../types';

interface StatCardProps { label: string; value: string | number; sub?: string; index: number }

function StatCard({ label, value, sub, index }: StatCardProps) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      variants={!reduced ? staggerItem : undefined}
      className="bg-surface-secondary rounded-2xl p-5 border border-slate-700 hover:border-slate-600 transition-colors"
    >
      <p className="text-slate-400 text-sm">{label}</p>
      <motion.p
        className="text-3xl font-bold text-white mt-1 tabular-nums"
        initial={!reduced ? { opacity: 0, y: 6 } : undefined}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...transition.slow, delay: 0.1 + index * 0.06 }}
      >
        {value}
      </motion.p>
      {sub && <p className="text-slate-500 text-xs mt-1">{sub}</p>}
    </motion.div>
  );
}

export function DashboardPage() {
  const { user } = useAppSelector((s) => s.auth);
  const { videos, isLoading } = useVideos();
  const [stats, setStats] = useState<VideoStats | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    videoService.getStats().then(setStats).catch(() => {});
  }, []);

  const processingVideos = videos.filter((v) => v.status === 'processing' || v.status === 'pending');
  const recentVideos = videos.slice(0, 6);

  return (
    <motion.div
      variants={!reduced ? staggerContainer : undefined}
      initial={!reduced ? 'hidden' : undefined}
      animate="visible"
      className="p-6 space-y-8"
    >
      {/* Header */}
      <motion.div variants={!reduced ? staggerItem : undefined}>
        <h1 className="text-2xl font-bold text-white">
          Welcome back, {user?.firstName}
        </h1>
        <p className="text-slate-400 mt-1 text-sm">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </motion.div>

      {/* Stats */}
      <motion.div
        variants={!reduced ? staggerContainer : undefined}
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {!stats ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard index={0} label="Total Videos"    value={stats.total} />
            <StatCard index={1} label="Ready to Stream" value={stats.byStatus?.completed ?? 0}  sub="processed" />
            <StatCard index={2} label="Safe Content"    value={stats.bySensitivity?.safe ?? 0}  sub="passed analysis" />
            <StatCard index={3} label="Flagged Content" value={stats.bySensitivity?.flagged ?? 0} sub="requires review" />
          </>
        )}
      </motion.div>

      {/* Active processing */}
      {processingVideos.length > 0 && (
        <motion.section variants={!reduced ? staggerItem : undefined}>
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <span className="relative flex w-2.5 h-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full w-2.5 h-2.5 bg-amber-400" />
            </span>
            Processing
          </h2>
          <StaggerGrid>
            {processingVideos.map((v) => (
              <VideoCard key={v._id} video={v} />
            ))}
          </StaggerGrid>
        </motion.section>
      )}

      {/* Recent videos */}
      <motion.section variants={!reduced ? staggerItem : undefined}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Recent Videos</h2>
          <Link
            to="/videos"
            className="text-brand-400 hover:text-brand-300 text-sm font-medium transition-colors"
          >
            View all →
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => <VideoCardSkeleton key={i} />)}
          </div>
        ) : recentVideos.length === 0 ? (
          <motion.div
            initial={!reduced ? { opacity: 0 } : undefined}
            animate={{ opacity: 1 }}
            className="bg-surface-secondary rounded-2xl border border-slate-700 border-dashed p-12 text-center"
          >
            <p className="text-slate-400 mb-3">No videos yet</p>
            {canUpload(user?.role) && (
              <Link
                to="/upload"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-medium transition-colors"
              >
                Upload your first video
              </Link>
            )}
          </motion.div>
        ) : (
          <StaggerGrid>
            {recentVideos.map((v) => (
              <VideoCard key={v._id} video={v} />
            ))}
          </StaggerGrid>
        )}
      </motion.section>
    </motion.div>
  );
}
