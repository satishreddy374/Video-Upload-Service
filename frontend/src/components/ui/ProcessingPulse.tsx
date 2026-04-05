interface ProcessingPulseProps {
  label?: string;
  stage?: string;
  progress?: number;
}

/**
 * Pulsing "Processing" indicator — used on video cards and status displays.
 * Two concentric rings animate outward to signal active work.
 */
export function ProcessingPulse({ label = 'Processing', stage, progress }: ProcessingPulseProps) {
  return (
    <div className="flex items-center gap-2.5">
      {/* Pulse rings */}
      <div className="relative flex-shrink-0 w-3 h-3">
        <span className="absolute inset-0 rounded-full bg-amber-400 opacity-75 animate-ping" />
        <span className="relative block w-3 h-3 rounded-full bg-amber-400" />
      </div>

      <div className="min-w-0">
        <p className="text-xs font-medium text-amber-300">{label}</p>
        {stage && (
          <p className="text-xs text-slate-500 truncate">{stage}</p>
        )}
      </div>

      {progress !== undefined && (
        <span className="ml-auto text-xs font-mono text-slate-400 flex-shrink-0">
          {progress}%
        </span>
      )}
    </div>
  );
}
