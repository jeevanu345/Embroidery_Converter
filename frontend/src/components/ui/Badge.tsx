import type { JobStatus } from '@/types';

type BadgeVariant = JobStatus | 'default' | 'info' | 'warning';

const variantStyles: Record<BadgeVariant, string> = {
  pending: 'bg-muted/20 text-muted border-muted/30',
  queued: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  processing: 'bg-accent/10 text-accent border-accent/20 animate-pulse',
  complete: 'bg-success/10 text-success border-success/20',
  failed: 'bg-danger/10 text-danger border-danger/20',
  deleted: 'bg-muted/10 text-muted/60 border-muted/20 line-through',
  default: 'bg-elevated text-muted border-border-subtle',
  info: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  warning: 'bg-warning/10 text-warning border-warning/20',
};

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

export default function Badge({ variant = 'default', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
