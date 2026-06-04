import { Router } from 'express';
import { z } from 'zod';
import { config } from '@/config';
import { requireAuth } from '@/middleware/auth';
import { validate } from '@/middleware/validate';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendSuccess } from '@/utils/apiResponse';
import { BillingService } from '@/services/BillingService';
import type { SubscriptionTier } from '@/types';

const router = Router();

// Plan change validation
const checkoutSchema = z.object({
  tier: z.enum(['starter', 'pro', 'enterprise']),
  billingInterval: z.enum(['monthly', 'yearly']),
});

// GET /api/billing/plans
router.get(
  '/plans',
  asyncHandler(async (_req, res) => {
    const plans = await BillingService.getPlans();
    res.setHeader('Cache-Control', 'public, max-age=86400');
    sendSuccess(res, { plans });
  })
);

// POST /api/billing/checkout
router.post(
  '/checkout',
  requireAuth,
  validate(checkoutSchema),
  asyncHandler(async (req, res) => {
    const { tier, billingInterval } = req.body as z.infer<typeof checkoutSchema>;
    const url = await BillingService.createCheckoutSession(req.user!.id, tier, billingInterval);
    sendSuccess(res, { checkoutUrl: url });
  })
);

// POST /api/billing/portal
router.post(
  '/portal',
  requireAuth,
  asyncHandler(async (req, res) => {
    const url = await BillingService.createPortalSession(req.user!.id);
    sendSuccess(res, { portalUrl: url });
  })
);

// POST /api/billing/webhook
router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const signature = req.headers['stripe-signature'];
    if (!signature || typeof signature !== 'string') {
      res.status(400).json({
        success: false,
        data: null,
        error: { code: 'WEBHOOK_ERROR', message: 'Missing stripe-signature header' },
      });
      return;
    }

    try {
      const result = await BillingService.handleWebhook(signature, req.body);
      sendSuccess(res, result);
    } catch (err: any) {
      if (err.message === 'Invalid signature') {
        res.status(400).json({
          success: false,
          data: null,
          error: { code: 'WEBHOOK_ERROR', message: 'Invalid signature' },
        });
        return;
      }
      throw err;
    }
  })
);

// GET /api/billing/usage
router.get(
  '/usage',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await BillingService.getUsage(req.user!.id);
    res.setHeader('Cache-Control', 'private, max-age=60');
    sendSuccess(res, data);
  })
);

export default router;
