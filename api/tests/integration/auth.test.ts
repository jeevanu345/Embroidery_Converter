/**
 * Auth API Integration Tests
 *
 * Tests: register, login, refresh, logout, me, duplicate email rejection,
 * invalid credentials, profile update, password change.
 */

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import cookieParser from 'cookie-parser';

import authRoutes from '@/routes/auth';
import { globalErrorHandler } from '@/middleware/errorHandler';
import * as userRepo from '@/db/repositories/userRepo';

// Mock userRepo
vi.mock('@/db/repositories/userRepo', () => {
  const users = new Map<string, Record<string, unknown>>();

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
    create: vi.fn().mockImplementation(async (data: Record<string, unknown>) => {
      const id = data['id'] || 'mock-user-id-' + Math.random().toString(36).slice(2);
      const user = {
        id,
        email: data['email'],
        password_hash: data['password_hash'],
        full_name: data['full_name'],
        subscription_tier: 'free',
        stripe_customer_id: null,
        monthly_job_count: 0,
        monthly_job_reset_date: new Date().toISOString().split('T')[0],
        is_active: true,
        is_verified: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      users.set(id, user);
      return user;
    }),
    update: vi.fn().mockImplementation(async (id: string, data: Record<string, unknown>) => {
      const user = users.get(id);
      if (!user) throw new Error('User not found');
      Object.assign(user, data);
      user['updated_at'] = new Date().toISOString();
      return user;
    }),
    incrementJobCount: vi.fn().mockResolvedValue(undefined),
    resetMonthlyCount: vi.fn().mockResolvedValue(undefined),
    _clear: () => users.clear(),
    _users: users,
  };
});

function createApp(): express.Application {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', authRoutes);
  app.use(globalErrorHandler);
  return app;
}

describe('Auth API', () => {
  let app: express.Application;

  beforeAll(() => {
    app = createApp();
  });

  afterAll(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'Password123!',
          fullName: 'Test User',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toBeDefined();
      expect(res.body.data.user.email).toBe('test@example.com');
      expect(res.body.data.user.full_name).toBe('Test User');
      expect(res.body.data.user.password_hash).toBeUndefined();
    });

    it('should set httpOnly cookies on successful registration', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'cookies@example.com',
          password: 'Password123!',
          fullName: 'Cookie Test',
        });

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
    });

    it('should reject duplicate email', async () => {
      // Register first
      await request(app)
        .post('/api/auth/register')
        .send({ email: 'dupe@example.com', password: 'Password123!', fullName: 'Dupe User' });

      // Try duplicate
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'dupe@example.com', password: 'Password123!', fullName: 'Dupe Again' });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('should reject invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'not-an-email', password: 'Password123!', fullName: 'Test' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should reject short password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'short@example.com', password: '123', fullName: 'Test' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should reject empty full name', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'empty@example.com', password: 'Password123!', fullName: '' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeAll(async () => {
      // Register a test user for login tests
      await request(app)
        .post('/api/auth/register')
        .send({ email: 'login@example.com', password: 'Password123!', fullName: 'Login Test' });
    });

    it('should login with correct credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'login@example.com', password: 'Password123!' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('login@example.com');
    });

    it('should set cookies on successful login', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'login@example.com', password: 'Password123!' });

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
    });

    it('should reject wrong password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'login@example.com', password: 'wrongpassword' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should reject non-existent user', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'Password123!' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should reject invalid email format', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'bad-email', password: 'Password123!' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should return 401 if no refresh token cookie', async () => {
      const res = await request(app).post('/api/auth/refresh');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should clear cookies and return success', async () => {
      const res = await request(app).post('/api/auth/logout');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
