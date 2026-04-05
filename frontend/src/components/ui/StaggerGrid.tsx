import { motion } from 'framer-motion';
import { staggerContainer } from '../../lib/motion';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../utils/cn';

interface StaggerGridProps {
  children: React.ReactNode;
  className?: string;
  cols?: string;
}

/**
 * Grid container that staggers its children's entrance animations.
 * Children should use AnimatedCard with stagger=true, or staggerItem variants.
 */
export function StaggerGrid({ children, className, cols }: StaggerGridProps) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      variants={!reduced ? staggerContainer : undefined}
      initial={!reduced ? 'hidden' : undefined}
      animate={!reduced ? 'visible' : undefined}
      className={cn(
        cols ?? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4',
        className,
      )}
    >
      {children}
    </motion.div>
  );
}
