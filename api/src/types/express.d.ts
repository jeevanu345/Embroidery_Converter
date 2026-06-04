import type { SubscriptionTier } from '@/types';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        subscriptionTier: SubscriptionTier;
      };
    }
  }
}

export {};
