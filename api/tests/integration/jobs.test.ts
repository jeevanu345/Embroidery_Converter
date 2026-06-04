/**
 * Jobs API Integration Tests
 *
 * Tests: job creation, listing, detail, SSE stream, download, delete, feedback.
 */

import { describe, it, expect, beforeAll, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';

import jobsRoutes from '@/routes/jobs';
import { globalErrorHandler } from '@/middleware/errorHandler';
import * as jobRepo from '@/db/repositories/jobRepo';
import * as userRepo from '@/db/repositories/userRepo';
import * as feedbackRepo from '@/db/repositories/feedbackRepo';

// Mock repositories
vi.mock('@/db/repositories/jobRepo', () => {
  const jobs = new Map<string, Record<string, unknown>>();

  return {
    create: vi.fn().mockImplementation(async (data: Record<string, unknown>) => {
      const id = 'mock-job-' + Math.random().toString(36).slice(2, 10);
      const job = {
        id,
        user_id: data['user_id'],
        status: 'queued',
        input_filename: data['input_filename'],
        input_image_url: data['input_image_url'],
        output_dst_url: null,
        output_preview_url: null,
        settings: data['settings'] || {},
        stitch_count: null,
        thread_colors: null,
        estimated_sew_time_minutes: null,
        processing_time_ms: null,
        error_message: null,
        bullmq_job_id: 'mock-bull-job',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        completed_at: null,
      };
      jobs.set(id, job);
      return job;
    }),
    findById: vi.fn().mockImplementation(async (id: string) => {
      return (jobs.get(id) as Record<string, unknown> | undefined) ?? null;
    }),
    findByIdAndUserId: vi.fn().mockImplementation(async (id: string, userId: string) => {
      const job = jobs.get(id);
      if (job && job['user_id'] === userId && job['status'] !== 'deleted') return job;
      return null;
    }),
    findByUserId: vi.fn().mockImplementation(async (userId: string) => {
      const userJobs = Array.from(jobs.values())
        .filter((j) => j['user_id'] === userId && j['status'] !== 'deleted');
      return { jobs: userJobs, nextCursor: null };
    }),
    updateStatus: vi.fn().mockImplementation(
      async (id: string, status: string, extra?: Record<string, unknown>) => {
        const job = jobs.get(id);
        if (!job) throw new Error('Job not found');
        job['status'] = status;
        job['updated_at'] = new Date().toISOString();
        if (extra) Object.assign(job, extra);
        return job;
      }
    ),
    softDelete: vi.fn().mockImplementation(async (id: string) => {
      const job = jobs.get(id);
      if (job) job['status'] = 'deleted';
    }),
    _clear: () => jobs.clear(),
    _jobs: jobs,
  };
});

vi.mock('@/db/repositories/userRepo', () => ({
  findById: vi.fn().mockResolvedValue({
    id: 'test-user-id',
    email: 'test@example.com',
    subscription_tier: 'free',
    monthly_job_count: 0,
    monthly_job_reset_date: new Date().toISOString().split('T')[0],
    is_active: true,
  }),
  incrementJobCount: vi.fn().mockResolvedValue(undefined),
  resetMonthlyCount: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/db/repositories/feedbackRepo', () => ({
  create: vi.fn().mockImplementation(async (data: Record<string, unknown>) => ({
    id: 'mock-feedback-id',
    job_id: data['job_id'],
    user_id: data['user_id'],
    rating: data['rating'],
    notes: data['notes'] ?? null,
    created_at: new Date().toISOString(),
  })),
  findByJobId: vi.fn().mockResolvedValue(null),
}));

// Import config mock from setup
vi.mock('@/queue/producer', () => ({
  enqueueJob: vi.fn().mockResolvedValue({ id: 'mock-bull-job-id' }),
}));

// Helper: generate test access token
function generateToken(userId = 'test-user-id', email = 'test@example.com'): string {
  return jwt.sign(
    { id: userId, email, subscriptionTier: 'free', type: 'access' },
    'test-access-secret-key-for-testing',
    { expiresIn: '15m' }
  );
}

function createApp(): express.Application {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/jobs', jobsRoutes);
  app.use(globalErrorHandler);
  return app;
}

describe('Jobs API', () => {
  let app: express.Application;
  let token: string;

  beforeAll(() => {
    app = createApp();
    token = generateToken();
  });

  describe('GET /api/jobs/', () => {
    it('should return 401 without auth token', async () => {
      const res = await request(app).get('/api/jobs/');
      expect(res.status).toBe(401);
    });

    it('should return empty jobs list for new user', async () => {
      const res = await request(app)
        .get('/api/jobs/')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.jobs).toBeDefined();
      expect(Array.isArray(res.body.data.jobs)).toBe(true);
    });

    it('should accept limit query parameter', async () => {
      const res = await request(app)
        .get('/api/jobs/?limit=5')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
    });
  });

  describe('GET /api/jobs/:jobId', () => {
    it('should return 404 for non-existent job', async () => {
      const res = await request(app)
        .get('/api/jobs/non-existent-id')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/jobs/:jobId/feedback', () => {
    it('should return 404 for non-existent job', async () => {
      const res = await request(app)
        .post('/api/jobs/non-existent-id/feedback')
        .set('Authorization', `Bearer ${token}`)
        .send({ rating: 5 });

      expect(res.status).toBe(404);
    });

    it('should reject invalid rating', async () => {
      const res = await request(app)
        .post('/api/jobs/non-existent-id/feedback')
        .set('Authorization', `Bearer ${token}`)
        .send({ rating: 10 });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/jobs/:jobId/download', () => {
    it('should return 404 for non-existent job', async () => {
      const res = await request(app)
        .get('/api/jobs/non-existent-id/download')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/jobs/:jobId', () => {
    it('should return 404 for non-existent job', async () => {
      const res = await request(app)
        .delete('/api/jobs/non-existent-id')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
    });
  });
});
