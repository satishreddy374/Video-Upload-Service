/**
 * Motion System — Video Platform
 *
 * Centralised animation config. All animation constants, easing curves,
 * transition presets, and reusable Framer Motion variants live here.
 *
 * Philosophy: motion communicates state — never decorates for its own sake.
 * Every value mirrors what Vercel / Linear / Stripe use in production.
 */

import type { Variants, Transition } from 'framer-motion';

// ─── Easing curves ────────────────────────────────────────────────────────────
export const ease = {
  out:      [0.0, 0.0, 0.2, 1.0] as const,   // Material easeOut
  in:       [0.4, 0.0, 1.0, 1.0] as const,
  inOut:    [0.4, 0.0, 0.2, 1.0] as const,
  spring:   { type: 'spring', stiffness: 380, damping: 30 } as const,
  snappy:   { type: 'spring', stiffness: 600, damping: 40 } as const,
} as const;

// ─── Transition presets ───────────────────────────────────────────────────────
export const transition = {
  fast:   { duration: 0.15, ease: ease.out } satisfies Transition,
  normal: { duration: 0.25, ease: ease.out } satisfies Transition,
  slow:   { duration: 0.4,  ease: ease.out } satisfies Transition,
  page:   { duration: 0.35, ease: ease.out } satisfies Transition,
  spring: ease.spring satisfies Transition,
  snappy: ease.snappy satisfies Transition,
} as const;

// ─── Shared variants ──────────────────────────────────────────────────────────

/** Fade in — simple opacity only */
export const fadeIn: Variants = {
  hidden:  { opacity: 0 },
  visible: { opacity: 1, transition: transition.normal },
  exit:    { opacity: 0, transition: transition.fast },
};

/** Slide up + fade — page / section entrance */
export const slideUp: Variants = {
  hidden:  { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: transition.page },
  exit:    { opacity: 0, y: -8, transition: transition.fast },
};

/** Slide in from right — drawers, sidebars */
export const slideInRight: Variants = {
  hidden:  { opacity: 0, x: 24 },
  visible: { opacity: 1, x: 0, transition: transition.normal },
  exit:    { opacity: 0, x: 24, transition: transition.fast },
};

/** Scale + fade — modals, popovers, cards */
export const scaleIn: Variants = {
  hidden:  { opacity: 0, scale: 0.95 },
  visible: { opacity: 1, scale: 1, transition: transition.normal },
  exit:    { opacity: 0, scale: 0.97, transition: transition.fast },
};

/** Stagger container — wraps a list of children that animate in sequence */
export const staggerContainer: Variants = {
  hidden:  { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
      delayChildren:   0.05,
    },
  },
};

/** Stagger item — used as child of staggerContainer */
export const staggerItem: Variants = {
  hidden:  { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: ease.out } },
};

/** Card hover — elevation lift */
export const cardHover = {
  rest:  { scale: 1,    y: 0,  boxShadow: '0 1px 3px rgba(0,0,0,0.3)' },
  hover: { scale: 1.02, y: -2, boxShadow: '0 12px 40px rgba(0,0,0,0.5)' },
};

/** Button press — tap feedback */
export const buttonTap = { scale: 0.97 };

/** Shake — error feedback */
export const shake: Variants = {
  shake: {
    x: [0, -8, 8, -6, 6, -3, 3, 0],
    transition: { duration: 0.5, ease: ease.inOut },
  },
};

/** Modal backdrop */
export const backdrop: Variants = {
  hidden:  { opacity: 0 },
  visible: { opacity: 1, transition: transition.normal },
  exit:    { opacity: 0, transition: transition.fast },
};
