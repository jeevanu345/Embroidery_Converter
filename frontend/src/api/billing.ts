import { apiGet, apiPost } from '@/api/client';
import type { PlanDefinition, SubscriptionTier } from '@/types';

export function getPlans(): Promise<PlanDefinition[]> {
  return apiGet<PlanDefinition[]>('/billing/plans');
}

export function createCheckout(tier: SubscriptionTier, billingInterval: 'monthly' | 'yearly'): Promise<{ checkoutUrl: string }> {
  return apiPost<{ checkoutUrl: string }>('/billing/checkout', { tier, billingInterval });
}

export function createPortalSession(): Promise<{ portalUrl: string }> {
  return apiPost<{ portalUrl: string }>('/billing/portal');
}

export function getUsage(): Promise<{ currentCount: number; limit: number; resetDate: string; tier: SubscriptionTier }> {
  return apiGet<{ currentCount: number; limit: number; resetDate: string; tier: SubscriptionTier }>('/billing/usage');
}
