import { motion } from 'framer-motion';
import { cardHover, staggerItem, transition } from '../../lib/motion';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../utils/cn';

interface AnimatedCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  /** When true, uses staggerItem variant so parent StaggerGrid can sequence it */
  stagger?: boolean;
}

/**
 * Card with hover elevation lift (scale + shadow) and optional stagger support.
 * GPU-only: only animates transform + box-shadow (composite layers).
 */
export function AnimatedCard({ children, className, onClick, stagger = false }: AnimatedCardProps) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      variants={stagger ? staggerItem : undefined}
      initial={stagger ? 'hidden' : undefined}
      animate={stagger ? 'visible' : undefined}
      whileHover={!reduced ? cardHover.hover : undefined}
      transition={transition.snappy}
      onClick={onClick}
      className={cn('cursor-default', onClick && 'cursor-pointer', className)}
      style={{ willChange: 'transform, box-shadow' }}
    >
      {children}
    </motion.div>
  );
}
