/**
 * Billing API Integration Tests
 *
 * Tests: plans listing, checkout, portal, webhook, usage.
 */

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';

import billingRoutes from '@/routes/billing';
import { globalErrorHandler } from '@/middleware/errorHandler';
import * as userRepo from '@/db/repositories/userRepo';

// Mock userRepo
vi.mock('@/db/repositories/userRepo', () => {
  const users = new Map<string, Record<string, unknown>>();
  // Pre-seed a test user with stripe customer
  users.set('test-user-with-stripe', {
    id: 'test-user-with-stripe',
    email: 'stripe@example.com',
    password_hash: 'hash',
    full_name: 'Stripe User',
    subscription_tier: 'starter',
    stripe_customer_id: 'cus_mock',
    monthly_job_count: 5,
    monthly_job_reset_date: new Date().toISOString().split('T')[0],
    is_active: true,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
  // Standard user for checkout
  users.set('test-user-id', {
    id: 'test-user-id',
    email: 'test@example.com',
    password_hash: 'hash',
    full_name: 'Test User',
    subscription_tier: 'free',
    stripe_customer_id: null,
    monthly_job_count: 2,
    monthly_job_reset_date: new Date().toISOString().split('T')[0],
    is_active: true,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  return {
    findById: vi.fn().mockImplementation(async (id: string) => {
      return (users.get(id) as Record<string, unknown> | undefined) ?? null;
    }),
    findByEmail: vi.fn().mockImplementation(async (email: string) => {
      for (const u of users.values()) {
        if (u['email'] === email) return u;
      }
      return null;
    }),
    create: vi.fn(),
    update: vi.fn().mockImplementation(async (id: string, data: Record<string, unknown>) => {
      const user = users.get(id);
      if (!user) throw new Error('User not found');
      Object.assign(user, data);
      return user;
    }),
    incrementJobCount: vi.fn(),
    resetMonthlyCount: vi.fn(),
    _clear: () => users.clear(),
    _users: users,
  };
});

vi.mock('@/db/repositories/jobRepo', () => ({
  findByUserId: vi.fn().mockResolvedValue({ jobs: [], nextCursor: null }),
  findByIdAndUserId: vi.fn().mockResolvedValue(null),
}));

// Helper: generate test access token
function generateToken(userId = 'test-user-id', subscriptionTier = 'free'): string {
  return jwt.sign(
    { id: userId, email: 'test@example.com', subscriptionTier, type: 'access' },
    'test-access-secret-key-for-testing',
    { expiresIn: '15m' }
  );
}

function createApp(): express.Application {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/billing', billingRoutes);
  app.use(globalErrorHandler);
  return app;
}

describe('Billing API', () => {
  let app: express.Application;
  let token: string;

  beforeAll(() => {
    app = createApp();
    token = generateToken();
  });

  beforeEach(() => {
    // Reset test user stripe customer id if it was mutated
    const user = userRepo._users.get('test-user-id');
    if (user) user.stripe_customer_id = null;
  });

  describe('GET /api/billing/plans', () => {
    it('should return all plans (public endpoint)', async () => {
      const res = await request(app).get('/api/billing/plans');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.plans).toBeDefined();
      expect(Array.isArray(res.body.data.plans)).toBe(true);
      expect(res.body.data.plans.length).toBe(4);
    });

    it('should include free and paid plans', async () => {
      const res = await request(app).get('/api/billing/plans');

      const tiers = res.body.data.plans.map((p: Record<string, unknown>) => p.tier);
      expect(tiers).toContain('free');
      expect(tiers).toContain('starter');
      expect(tiers).toContain('pro');
      expect(tiers).toContain('enterprise');
    });

    it('each plan should have required fields', async () => {
      const res = await request(app).get('/api/billing/plans');

      for (const plan of res.body.data.plans) {
        expect(plan.name).toBeDefined();
        expect(plan.tier).toBeDefined();
        expect(typeof plan.monthlyPrice).toBe('number');
        expect(Array.isArray(plan.features)).toBe(true);
      }
    });
  });

  describe('POST /api/billing/checkout', () => {
    it('should return 401 without auth', async () => {
      const res = await request(app)
        .post('/api/billing/checkout')
        .send({ tier: 'starter', billingInterval: 'monthly' });

      expect(res.status).toBe(401);
    });

    it('should require authenticated user', async () => {
      const res = await request(app)
        .post('/api/billing/checkout')
        .set('Authorization', `Bearer ${token}`)
        .send({ tier: 'starter', billingInterval: 'monthly' });

      // The mock config has stripe price IDs set, so this should work
      expect([200, 400]).toContain(res.status);
    });

    it('should reject invalid tier', async () => {
      const res = await request(app)
        .post('/api/billing/checkout')
        .set('Authorization', `Bearer ${token}`)
        .send({ tier: 'free', billingInterval: 'monthly' });

      expect(res.status).toBe(400);
    });

    it('should reject invalid billing interval', async () => {
      const res = await request(app)
        .post('/api/billing/checkout')
        .set('Authorization', `Bearer ${token}`)
        .send({ tier: 'starter', billingInterval: 'weekly' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/billing/portal', () => {
    it('should return 401 without auth', async () => {
      const res = await request(app).post('/api/billing/portal');
      expect(res.status).toBe(401);
    });

    it('should require stripe customer id', async () => {
      // test-user-id has no stripe_customer_id
      const res = await request(app)
        .post('/api/billing/portal')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
    });

    it('should return portal URL for user with stripe customer', async () => {
      const stripeToken = generateToken('test-user-with-stripe', 'starter');
      const res = await request(app)
        .post('/api/billing/portal')
        .set('Authorization', `Bearer ${stripeToken}`);

      // Our mock will return a URL
      expect(res.status).toBe(200);
      expect(res.body.data.portalUrl).toBeDefined();
    });
  });

  describe('GET /api/billing/usage', () => {
    it('should return 401 without auth', async () => {
      const res = await request(app).get('/api/billing/usage');
      expect(res.status).toBe(401);
    });

    it('should return current usage for authenticated user', async () => {
      const res = await request(app)
        .get('/api/billing/usage')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.currentCount).toBeDefined();
      expect(res.body.data.limit).toBeDefined();
      expect(res.body.data.tier).toBeDefined();
    });
  });

  describe('POST /api/billing/webhook', () => {
    it('should return 400 without stripe signature', async () => {
      const res = await request(app)
        .post('/api/billing/webhook')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ type: 'checkout.session.completed' }));

      expect(res.status).toBe(400);
    });
  });
});
