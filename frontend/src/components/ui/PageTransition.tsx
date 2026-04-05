import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { slideUp } from '../../lib/motion';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface PageTransitionProps {
  children: React.ReactNode;
}

/**
 * Wraps a page with a smooth fade + slide-up entrance.
 * Keyed by pathname so navigating between pages replays the animation.
 */
export function PageTransition({ children }: PageTransitionProps) {
  const location = useLocation();
  const reduced = useReducedMotion();

  if (reduced) return <>{children}</>;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        variants={slideUp}
        initial="hidden"
        animate="visible"
        exit="exit"
        style={{ willChange: 'opacity, transform' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
