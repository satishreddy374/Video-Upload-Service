import { useReducedMotion as useFramerReducedMotion } from 'framer-motion';

/**
 * Returns true when the user has requested reduced motion via OS settings.
 * Use this to skip or simplify animations for accessibility.
 */
export function useReducedMotion(): boolean {
  return useFramerReducedMotion() ?? false;
}
