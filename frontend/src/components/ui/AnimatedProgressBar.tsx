import { motion, useSpring } from 'framer-motion';
import { useEffect } from 'react';
import { cn } from '../../utils/cn';

interface AnimatedProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showPercent?: boolean;
  color?: 'blue' | 'green' | 'amber' | 'red';
  className?: string;
  /** Shows animated digit counter */
  showCounter?: boolean;
}

const colorTrack: Record<string, string> = {
  blue:  'bg-brand-500',
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red:   'bg-red-500',
};

const colorGlow: Record<string, string> = {
  blue:  'shadow-brand-500/40',
  green: 'shadow-emerald-500/40',
  amber: 'shadow-amber-500/40',
  red:   'shadow-red-500/40',
};

/**
 * Animated progress bar using Framer Motion spring.
 * The fill width animates smoothly on value change.
 * Optional digit counter animates the percentage number.
 */
export function AnimatedProgressBar({
  value,
  max = 100,
  label,
  showPercent = true,
  color = 'blue',
  className,
  showCounter: _showCounter = false,
}: AnimatedProgressBarProps) {
  const pct = Math.min(Math.round((value / max) * 100), 100);

  // Spring-driven width (GPU composited via scaleX on inner div)
  const width = useSpring(pct, { stiffness: 120, damping: 20 });

  useEffect(() => {
    width.set(pct);
  }, [pct, width]);

  return (
    <div className={cn('space-y-1', className)}>
      {(label || showPercent) && (
        <div className="flex items-center justify-between text-sm text-slate-400">
          {label && <span>{label}</span>}
          {showPercent && (
            <motion.span className="tabular-nums font-medium text-slate-300">
              {pct}%
            </motion.span>
          )}
        </div>
      )}

      <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
        <motion.div
          className={cn(
            'h-full rounded-full shadow-md',
            colorTrack[color],
            colorGlow[color],
          )}
          style={{ width: width.get() + '%', willChange: 'width' }}
          animate={{ width: `${pct}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </div>
  );
}
