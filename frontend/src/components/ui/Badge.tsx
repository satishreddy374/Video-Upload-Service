import { cn } from '../../utils/cn';

type BadgeVariant = 'default' | 'success' | 'danger' | 'warning' | 'info' | 'neutral';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  default: 'bg-slate-700 text-slate-200',
  success: 'bg-emerald-900/60 text-emerald-300 border border-emerald-700',
  danger: 'bg-red-900/60 text-red-300 border border-red-700',
  warning: 'bg-amber-900/60 text-amber-300 border border-amber-700',
  info: 'bg-blue-900/60 text-blue-300 border border-blue-700',
  neutral: 'bg-slate-800 text-slate-400 border border-slate-600',
};

export function Badge({ variant = 'default', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium',
        variantStyles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
