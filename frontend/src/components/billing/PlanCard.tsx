import Button from '@/components/ui/Button';
import type { PlanDefinition, SubscriptionTier } from '@/types';

interface PlanCardProps {
  plan: PlanDefinition;
  currentTier?: SubscriptionTier;
  onSelect: (tier: SubscriptionTier, interval: 'monthly' | 'yearly') => void;
  isLoading?: boolean;
}

export default function PlanCard({ plan, currentTier, onSelect, isLoading }: PlanCardProps) {
  const isCurrent = currentTier === plan.tier;
  const isFeatured = plan.tier === 'pro';

  return (
    <div
      className={`bg-surface border rounded-xl p-6 flex flex-col ${
        isFeatured ? 'border-accent ring-1 ring-accent/30' : 'border-border-subtle'
      }`}
    >
      {isFeatured && (
        <div className="bg-accent text-black text-xs font-semibold px-3 py-1 rounded-full self-start mb-3">
          Most Popular
        </div>
      )}
      <h3 className="font-display font-bold text-lg capitalize">{plan.name}</h3>
      <p className="text-3xl font-bold mt-2">
        ${plan.monthlyPrice}
        <span className="text-sm text-muted font-normal">/mo</span>
      </p>
      <p className="text-xs text-muted mt-1">
        ${plan.yearlyPrice}/yr (save {Math.round((1 - plan.yearlyPrice / (plan.monthlyPrice * 12)) * 100)}%)
      </p>

      <ul className="mt-5 space-y-2 flex-1">
        {plan.features.map((feature, i) => (
          <li key={i} className="flex items-start gap-2 text-sm">
            <span className="text-success mt-0.5 shrink-0">✓</span>
            <span className="text-muted">{feature}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6 space-y-2">
        {isCurrent ? (
          <Button variant="secondary" disabled className="w-full">Current Plan</Button>
        ) : (
          <>
            <Button
              variant={isFeatured ? 'primary' : 'secondary'}
              onClick={() => onSelect(plan.tier, 'monthly')}
              loading={isLoading}
              className="w-full"
            >
              {currentTier && plan.tier < currentTier ? 'Downgrade' : 'Upgrade'} (Monthly)
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onSelect(plan.tier, 'yearly')}
              className="w-full"
            >
              {currentTier && plan.tier < currentTier ? 'Downgrade' : 'Upgrade'} (Yearly)
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
