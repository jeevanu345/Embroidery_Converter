import type { Request, Response, NextFunction } from 'express';
import { PLAN_LIMITS } from '@/types';
import type { SubscriptionTier } from '@/types';
import { QuotaExceededError } from '@/middleware/errorHandler';
import * as userRepo from '@/db/repositories/userRepo';
import { logger } from '@/utils/logger';

export async function quotaCheck(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      return next(new QuotaExceededError('Authentication required'));
    }

    const user = await userRepo.findById(req.user.id);
    if (!user) {
      return next(new QuotaExceededError('User not found'));
    }

    // Check if monthly reset is needed
    const resetDate = new Date(user.monthly_job_reset_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    resetDate.setHours(0, 0, 0, 0);

    if (resetDate < today) {
      await userRepo.resetMonthlyCount(user.id);
      user.monthly_job_count = 0;
    }

    const tier = user.subscription_tier as SubscriptionTier;
    const limit = PLAN_LIMITS[tier] ?? PLAN_LIMITS['free'];

    if (limit !== -1 && user.monthly_job_count >= limit) {
      logger.warn(
        { userId: user.id, tier, count: user.monthly_job_count, limit },
        'Job quota exceeded'
      );
      return next(
        new QuotaExceededError(
          `Monthly limit of ${limit} jobs reached. Upgrade your plan to continue.`
        )
      );
    }

    next();
  } catch (err) {
    logger.error({ err }, 'Quota check error');
    next(err);
  }
}
