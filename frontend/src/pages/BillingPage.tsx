import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPlans, createCheckout, createPortalSession, getUsage } from '@/api/billing';
import { useAppStore } from '@/store/useAppStore';
import QuotaMeter from '@/components/billing/QuotaMeter';
import type { SubscriptionTier } from '@/types';

export default function BillingPage() {
  const { user } = useAppStore();
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'yearly'>('monthly');
  const [loadingTier, setLoadingTier] = useState<string | null>(null);
  const isYearly = billingInterval === 'yearly';

  const { data: plans } = useQuery({
    queryKey: ['billing', 'plans'],
    queryFn: getPlans,
  });

  const { data: usage } = useQuery({
    queryKey: ['billing', 'usage'],
    queryFn: getUsage,
  });

  async function handleSelectPlan(tier: SubscriptionTier) {
    setLoadingTier(tier);
    try {
      const { checkoutUrl } = await createCheckout(tier, billingInterval);
      window.location.href = checkoutUrl;
    } catch {
      setLoadingTier(null);
    }
  }

  async function handleManageSubscription() {
    try {
      const { portalUrl } = await createPortalSession();
      window.location.href = portalUrl;
    } catch {}
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <h1 className="font-display font-bold text-2xl">Billing</h1>

      {/* Current Plan */}
      {usage && (
        <QuotaMeter
          used={usage.currentCount}
          tier={usage.tier}
          resetDate={usage.resetDate}
        />
      )}

      {/* Manage Subscription */}
      {user?.stripe_customer_id && (
        <div className="bg-surface border border-border-subtle rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="font-medium capitalize">{user.subscription_tier} Plan</p>
            <p className="text-sm text-muted">Manage your subscription, payment methods, and invoices.</p>
          </div>
          <button
            onClick={handleManageSubscription}
            className="border border-border-subtle hover:bg-elevated rounded-lg px-4 py-2 text-sm transition-colors shrink-0"
          >
            Manage Subscription
          </button>
        </div>
      )}

      {/* Plans */}
      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display font-bold text-xl">Available Plans</h2>
          <div className="bg-surface border border-border-subtle rounded-lg p-1 inline-flex">
            <button
              onClick={() => setBillingInterval('monthly')}
              className={`px-4 py-1.5 rounded-md text-sm transition-colors ${!isYearly ? 'bg-elevated text-white' : 'text-muted'}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingInterval('yearly')}
              className={`px-4 py-1.5 rounded-md text-sm transition-colors ${isYearly ? 'bg-elevated text-white' : 'text-muted'}`}
            >
              Yearly
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-4 gap-6">
          {(plans || [
            { name: 'Free', tier: 'free' as SubscriptionTier, monthlyPrice: 0, yearlyPrice: 0, jobLimit: 3, features: ['3 designs/month', 'Basic stitch types', 'DST export'], hasStripeIntegration: false },
            { name: 'Starter', tier: 'starter' as SubscriptionTier, monthlyPrice: 19, yearlyPrice: 190, jobLimit: 50, features: ['50 designs/month', 'All stitch types', 'Priority processing', 'Higher resolution', 'Email support'], hasStripeIntegration: true },
            { name: 'Pro', tier: 'pro' as SubscriptionTier, monthlyPrice: 49, yearlyPrice: 490, jobLimit: 200, features: ['200 designs/month', 'Advanced underlay', 'Custom palettes', 'Batch processing', 'API access', 'Slack support'], hasStripeIntegration: true },
            { name: 'Enterprise', tier: 'enterprise' as SubscriptionTier, monthlyPrice: 199, yearlyPrice: 1990, jobLimit: 'Unlimited', features: ['Unlimited designs', 'White-label', 'Custom ML', 'SSO', 'Dedicated support', 'SLA'], hasStripeIntegration: true },
          ]).map((plan) => {
            const price = isYearly ? plan.yearlyPrice : plan.monthlyPrice;
            const isFeatured = plan.tier === 'pro';
            const isCurrent = user?.subscription_tier === plan.tier;

            return (
              <div
                key={plan.tier}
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
                  ${price}
                  <span className="text-sm text-muted font-normal">/{isYearly ? 'yr' : 'mo'}</span>
                </p>
                <p className="text-xs text-muted mt-1">
                  {typeof plan.jobLimit === 'number' ? `${plan.jobLimit} designs/month` : plan.jobLimit}
                </p>
                <ul className="mt-5 space-y-2 flex-1">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <span className="text-success mt-0.5 shrink-0">✓</span>
                      <span className="text-muted">{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => handleSelectPlan(plan.tier)}
                  disabled={loadingTier === plan.tier || isCurrent || plan.tier === 'free'}
                  className={`mt-6 w-full rounded-xl py-2.5 font-semibold text-sm transition-colors disabled:opacity-50 ${
                    isCurrent
                      ? 'bg-surface border border-border-subtle text-muted'
                      : isFeatured
                      ? 'bg-accent hover:bg-accent-light text-black'
                      : 'bg-elevated hover:bg-border-subtle text-white'
                  }`}
                >
                  {isCurrent ? 'Current Plan' : loadingTier === plan.tier ? 'Loading...' : 'Upgrade'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
