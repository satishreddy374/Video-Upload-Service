import { motion } from 'framer-motion';
import { forwardRef } from 'react';
import { cn } from '../../utils/cn';
import { Spinner } from './Spinner';
import { buttonTap, transition } from '../../lib/motion';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface MotionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

const variantStyles = {
  primary:   'bg-brand-600 hover:bg-brand-700 text-white focus:ring-brand-500',
  secondary: 'bg-surface-tertiary hover:bg-slate-600 text-white focus:ring-slate-500',
  danger:    'bg-red-600 hover:bg-red-700 text-white focus:ring-red-500',
  ghost:     'hover:bg-surface-tertiary text-slate-300 focus:ring-slate-500',
};

const sizeStyles = {
  sm: 'px-3 py-1.5 text-sm rounded-lg',
  md: 'px-5 py-2.5 text-sm rounded-xl',
  lg: 'px-6 py-3 text-base rounded-xl',
};

export const MotionButton = forwardRef<HTMLButtonElement, MotionButtonProps>(
  ({ className, isLoading, variant = 'primary', size = 'md', disabled, children, ...props }, ref) => {
    const reduced = useReducedMotion();

    return (
      <motion.button
        ref={ref}
        whileTap={!reduced && !disabled ? buttonTap : undefined}
        whileHover={!reduced && !disabled ? { scale: 1.02 } : undefined}
        transition={transition.snappy}
        disabled={disabled || isLoading}
        className={cn(
          'relative inline-flex items-center justify-center gap-2 font-semibold',
          'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-surface',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          'transition-colors duration-150',
          variantStyles[variant],
          sizeStyles[size],
          className,
        )}
        style={{ willChange: 'transform' }}
        {...(props as React.ComponentProps<typeof motion.button>)}
      >
        {isLoading && <Spinner size="sm" className="absolute left-3" />}
        <span className={cn(isLoading && 'opacity-0')}>{children}</span>
        {isLoading && (
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner size="sm" />
          </span>
        )}
      </motion.button>
    );
  },
);

MotionButton.displayName = 'MotionButton';
