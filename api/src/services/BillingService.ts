import Stripe from 'stripe';
import { config } from '@/config';
import * as userRepo from '@/db/repositories/userRepo';
import { NotFoundError, ValidationError } from '@/middleware/errorHandler';
import { logger } from '@/utils/logger';
import { PLAN_LIMITS, type SubscriptionTier, type PlanDefinition } from '@/types';
import { redisManager } from '@/services/redis';

// Plan definitions
export const PLANS: Record<SubscriptionTier, PlanDefinition> = {
  free: {
    name: 'Free',
    tier: 'free',
    monthlyPrice: 0,
    yearlyPrice: 0,
    jobLimit: 3,
    features: [
      '3 designs / month',
      'Basic stitch quality',
      'DST file download',
      'PNG/JPEG input',
      'Up to 8 thread colors',
    ],
    stripePriceId: '',
  },
  starter: {
    name: 'Starter',
    tier: 'starter',
    monthlyPrice: 19,
    yearlyPrice: 190,
    jobLimit: 50,
    features: [
      '50 designs / month',
      'Enhanced stitch quality',
      'Priority processing',
      'Up to 12 thread colors',
      'Email support',
    ],
    stripePriceId: config.stripe.starterPriceId,
  },
  pro: {
    name: 'Pro',
    tier: 'pro',
    monthlyPrice: 49,
    yearlyPrice: 490,
    jobLimit: 200,
    features: [
      '200 designs / month',
      'Maximum stitch quality',
      'Fastest processing',
      'Up to 16 thread colors',
      'Advanced fabric presets',
      'Priority support',
    ],
    stripePriceId: config.stripe.proPriceId,
  },
  enterprise: {
    name: 'Enterprise',
    tier: 'enterprise',
    monthlyPrice: 199,
    yearlyPrice: 1990,
    jobLimit: -1,
    features: [
      'Unlimited designs',
      'Maximum stitch quality',
      'Dedicated processing',
      'Unlimited thread colors',
      'All fabric presets',
      'API access',
      'Dedicated support',
      'Custom integrations',
    ],
    stripePriceId: config.stripe.enterprisePriceId,
  },
};

export class BillingService {
  private static stripeInstance: Stripe | null = null;

  public static getStripe(): Stripe {
    if (!this.stripeInstance) {
      if (!config.stripe.secretKey) {
        throw new Error('Stripe secret key is not configured');
      }
      this.stripeInstance = new Stripe(config.stripe.secretKey, {
        apiVersion: '2024-11-20.acacia' as Stripe.LatestApiVersion,
      });
    }
    return this.stripeInstance;
  }

  public static async getPlans() {
    return Object.values(PLANS).map((p) => ({
      name: p.name,
      tier: p.tier,
      monthlyPrice: p.monthlyPrice,
      yearlyPrice: p.yearlyPrice,
      jobLimit: p.jobLimit === -1 ? 'Unlimited' : p.jobLimit,
      features: p.features,
      hasStripeIntegration: p.tier !== 'free',
    }));
  }

  public static async createCheckoutSession(userId: string, tier: SubscriptionTier, billingInterval: 'monthly' | 'yearly') {
    const plan = PLANS[tier];
    if (!plan || !plan.stripePriceId) {
      throw new ValidationError('Invalid plan selected');
    }

    const user = await userRepo.findById(userId);
    if (!user) throw new NotFoundError('User not found');

    const stripe = this.getStripe();
    let customerId = user.stripe_customer_id;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: { userId: user.id },
      });
      customerId = customer.id;
      await userRepo.update(user.id, { stripe_customer_id: customerId });
    }

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: plan.stripePriceId,
          quantity: 1,
        },
      ],
      success_url: `${config.frontendUrl}/billing?session_id={CHECKOUT_SESSION_ID}&status=success`,
      cancel_url: `${config.frontendUrl}/billing?status=cancelled`,
      metadata: {
        userId: user.id,
        tier,
      },
    });

    return session.url;
  }

  public static async createPortalSession(userId: string) {
    const user = await userRepo.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    if (!user.stripe_customer_id) throw new ValidationError('No active subscription to manage');

    const stripe = this.getStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripe_customer_id,
      return_url: `${config.frontendUrl}/billing`,
    });

    return session.url;
  }

  public static async handleWebhook(signature: string, body: Buffer) {
    const stripe = this.getStripe();
    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(
        body,
        signature,
        config.stripe.webhookSecret
      );
    } catch (err) {
      logger.error({ err }, 'Stripe webhook signature verification failed');
      throw new ValidationError('Invalid signature');
    }

    const redisClient = redisManager.getCommandClient();
    const eventId = event.id;
    const alreadyProcessed = await redisClient.get(`stripe_event:${eventId}`);
    if (alreadyProcessed) {
      return { received: true, alreadyProcessed: true };
    }

    await redisClient.set(`stripe_event:${eventId}`, '1', 'EX', 86400);

    try {
      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session;
          const userId = session.metadata?.userId;
          const tier = session.metadata?.tier as SubscriptionTier;

          if (userId && tier) {
            await userRepo.update(userId, { subscription_tier: tier });
            logger.info({ userId, tier }, 'Subscription activated via checkout');
          }
          break;
        }

        case 'customer.subscription.updated': {
          const subscription = event.data.object as Stripe.Subscription;
          const customerId = subscription.customer as string;
          
          let userId = subscription.metadata?.userId;
          const user = await userRepo.findByStripeCustomerId(customerId);
          if (user) userId = user.id;
          
          if (userId) {
            const priceId = subscription.items.data[0]?.price.id;
            const tier = this.getTierFromPriceId(priceId);
            if (tier) {
              await userRepo.update(userId, { subscription_tier: tier });
            }
          }
          break;
        }

        case 'customer.subscription.deleted': {
          const subscription = event.data.object as Stripe.Subscription;
          const customerId = subscription.customer as string;
          
          let userId = subscription.metadata?.userId;
          const user = await userRepo.findByStripeCustomerId(customerId);
          if (user) userId = user.id;

          if (userId) {
            await userRepo.update(userId, { subscription_tier: 'free' });
            logger.info({ userId }, 'Subscription deleted, downgraded to free');
          }
          break;
        }

        default:
          logger.debug({ eventType: event.type }, 'Unhandled Stripe webhook event');
      }
    } catch (err) {
      logger.error({ err, eventType: event.type }, 'Error processing Stripe webhook');
      throw err;
    }

    return { received: true };
  }

  public static async getUsage(userId: string) {
    const user = await userRepo.findById(userId);
    if (!user) throw new NotFoundError('User not found');

    const tier = user.subscription_tier as SubscriptionTier;
    const limit = PLAN_LIMITS[tier] ?? PLAN_LIMITS['free'];

    return {
      currentCount: user.monthly_job_count,
      limit: limit === -1 ? 'Unlimited' : limit,
      resetDate: user.monthly_job_reset_date,
      tier,
    };
  }

  private static getTierFromPriceId(priceId: string | undefined): SubscriptionTier | null {
    if (!priceId) return null;
    if (priceId === config.stripe.starterPriceId) return 'starter';
    if (priceId === config.stripe.proPriceId) return 'pro';
    if (priceId === config.stripe.enterprisePriceId) return 'enterprise';
    return null;
  }
}
