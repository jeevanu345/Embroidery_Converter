interface ProgressBarProps {
  progress: number;
  label?: string;
  showPercentage?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const heightClasses = {
  sm: 'h-1',
  md: 'h-2',
  lg: 'h-3',
};

export default function ProgressBar({
  progress,
  label,
  showPercentage = false,
  size = 'md',
  className = '',
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, progress));

  return (
    <div className={className}>
      {(label || showPercentage) && (
        <div className="flex justify-between items-center mb-1">
          {label && <span className="text-sm text-muted">{label}</span>}
          {showPercentage && <span className="text-xs text-muted">{Math.round(clamped)}%</span>}
        </div>
      )}
      <div className={`w-full bg-elevated rounded-full overflow-hidden ${heightClasses[size]}`}>
        <div
          className="h-full bg-accent rounded-full transition-all duration-500 ease-out animate-shimmer"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
