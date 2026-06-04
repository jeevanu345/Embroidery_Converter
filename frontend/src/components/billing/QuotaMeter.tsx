import ProgressBar from '@/components/ui/ProgressBar';
import type { SubscriptionTier } from '@/types';

const tierLimits: Record<SubscriptionTier, number> = {
  free: 3,
  starter: 50,
  pro: 200,
  enterprise: Infinity,
};

interface QuotaMeterProps {
  used: number;
  tier: SubscriptionTier;
  resetDate?: string;
}

export default function QuotaMeter({ used, tier, resetDate }: QuotaMeterProps) {
  const limit = tierLimits[tier];
  const pct = limit === Infinity ? 0 : Math.min(100, Math.round((used / limit) * 100));
  const isNearLimit = limit !== Infinity && used >= limit * 0.8;

  return (
    <div className="bg-surface border border-border-subtle rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium capitalize">{tier} Plan</span>
        <span className="text-sm text-muted">
          {used} {limit !== Infinity && `/ ${limit}`} designs
        </span>
      </div>
      <ProgressBar progress={pct} size="sm" />
      {isNearLimit && (
        <p className="text-xs text-warning mt-2">
          ⚠ You're approaching your monthly limit. Consider upgrading.
        </p>
      )}
      {resetDate && limit !== Infinity && (
        <p className="text-xs text-muted mt-1">
          Resets on {new Date(resetDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
        </p>
      )}
    </div>
  );
}
