import { cn } from '../../utils/cn';

interface SkeletonProps {
  className?: string;
}

/**
 * Single shimmer skeleton line.
 * GPU-accelerated via CSS `transform: translateX` inside @keyframes.
 */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg bg-slate-800',
        className,
      )}
    >
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-slate-700/50 to-transparent" />
    </div>
  );
}

/** Skeleton for a video card thumbnail + metadata */
export function VideoCardSkeleton() {
  return (
    <div className="bg-surface-secondary rounded-2xl overflow-hidden border border-slate-700/60">
      {/* Thumbnail */}
      <Skeleton className="aspect-video w-full rounded-none" />
      {/* Body */}
      <div className="p-3 space-y-2.5">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-3/5" />
        <div className="flex gap-2 pt-1">
          <Skeleton className="h-5 w-14 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <div className="flex justify-between pt-2 border-t border-slate-700/50">
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-3 w-8" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
    </div>
  );
}

/** Skeleton for a stats card */
export function StatCardSkeleton() {
  return (
    <div className="bg-surface-secondary rounded-2xl p-5 border border-slate-700">
      <Skeleton className="h-3 w-24 mb-3" />
      <Skeleton className="h-8 w-16 mb-2" />
      <Skeleton className="h-2.5 w-20" />
    </div>
  );
}

/** Full-grid skeleton for video library */
export function VideoGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <VideoCardSkeleton key={i} />
      ))}
    </div>
  );
}
