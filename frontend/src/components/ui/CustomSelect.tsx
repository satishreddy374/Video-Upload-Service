import { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../utils/cn';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface SelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  className?: string;
}

const dropdownVariants = {
  hidden: { opacity: 0, y: -6, scale: 0.97 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.15, ease: 'easeOut' as const } },
  exit:   { opacity: 0, y: -4, scale: 0.97, transition: { duration: 0.1 } },
};

export function CustomSelect({ value, options, onChange, className }: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open]);

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium',
          'bg-surface-tertiary border text-slate-300',
          'focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors duration-150',
          open ? 'border-brand-500 text-white' : 'border-slate-600 hover:border-slate-500 hover:text-white',
        )}
      >
        <span className="truncate max-w-[120px]">{selected?.label}</span>
        <motion.svg
          animate={!reduced ? { rotate: open ? 180 : 0 } : undefined}
          transition={{ duration: 0.2 }}
          className="w-4 h-4 text-slate-400 flex-shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </motion.svg>
      </button>

      {/* Dropdown */}
      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            variants={!reduced ? dropdownVariants : undefined}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={cn(
              'absolute z-50 mt-1.5 min-w-full right-0',
              'bg-surface-secondary border border-slate-600/80 rounded-xl shadow-2xl shadow-black/50',
              'py-1 overflow-hidden',
            )}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <li key={opt.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => { onChange(opt.value); setOpen(false); }}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left transition-colors duration-100',
                      isSelected
                        ? 'text-brand-400 bg-brand-950/40'
                        : 'text-slate-300 hover:bg-surface-tertiary hover:text-white',
                    )}
                  >
                    {/* Checkmark for selected */}
                    <span className="w-3.5 flex-shrink-0">
                      {isSelected && (
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </span>
                    <span className="whitespace-nowrap">{opt.label}</span>
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
