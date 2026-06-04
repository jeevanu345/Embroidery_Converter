/**
 * Repository Unit Tests
 *
 * Tests for userRepo, jobRepo, and feedbackRepo.
 * Uses a mocked database pool.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

// We test the repository patterns by mocking the DB layer
vi.mock('@/db/pool', () => {
  const rows: Record<string, unknown>[] = [];

  const mockQuery = async <T>(sql: string, params: unknown[]): Promise<T[]> => {
      // Simulate basic DB operations
      if (sql.includes('INSERT INTO users')) {
        const user = {
          id: params[5] || 'mock-id-' + Date.now(),
          email: params[0],
          password_hash: params[1],
          full_name: params[2],
          subscription_tier: 'free',
          stripe_customer_id: null,
          monthly_job_count: 0,
          monthly_job_reset_date: new Date().toISOString().split('T')[0],
          is_active: true,
          is_verified: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        return [user] as unknown as T[];
      }

      if (sql.includes('INSERT INTO jobs')) {
        const job = {
          id: 'mock-job-' + Date.now(),
          user_id: params[0],
          status: 'queued',
          input_filename: params[1],
          input_image_url: params[2],
          output_dst_url: null,
          output_preview_url: null,
          settings: params[3] ? JSON.parse(params[3] as string) : {},
          stitch_count: null,
          thread_colors: null,
          estimated_sew_time_minutes: null,
          processing_time_ms: null,
          error_message: null,
          bullmq_job_id: params[4] || null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          completed_at: null,
        };
        return [job] as unknown as T[];
      }

      if (sql.includes('INSERT INTO feedback')) {
        const feedback = {
          id: 'mock-feedback-id',
          job_id: params[0],
          user_id: params[1],
          rating: params[2],
          notes: params[3] || null,
          created_at: new Date().toISOString(),
        };
        return [feedback] as unknown as T[];
      }

      if (sql.includes('RETURNING *') && sql.includes('UPDATE')) {
        // Return first param (id) as part of updated row
        return [{ id: params[0], updated_at: new Date().toISOString() }] as unknown as T[];
      }

    return rows as unknown as T[];
  };

  return {
    pool: {
      query: vi.fn().mockImplementation(async (sql: string, params: unknown[]) => {
        return { rows: await mockQuery(sql, params) };
      }),
    },
    query: vi.fn().mockImplementation(mockQuery),
    getClient: vi.fn().mockResolvedValue({
      query: vi.fn(),
      release: vi.fn(),
    }),
    testConnection: vi.fn().mockResolvedValue(undefined),
    closePool: vi.fn().mockResolvedValue(undefined),
  };
});

import * as userRepo from '@/db/repositories/userRepo';
import * as jobRepo from '@/db/repositories/jobRepo';
import * as feedbackRepo from '@/db/repositories/feedbackRepo';

describe('User Repository', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('create', () => {
    it('should create a user and return typed object', async () => {
      const user = await userRepo.create({
        email: 'new@example.com',
        password_hash: 'hashed_password',
        full_name: 'New User',
      });

      expect(user).toBeDefined();
      expect(user.email).toBe('new@example.com');
      expect(user.full_name).toBe('New User');
      expect(user.subscription_tier).toBe('free');
      expect(user.id).toBeDefined();
    });
  });

  describe('findByEmail', () => {
    it('should return null for unknown email (in mock)', async () => {
      const user = await userRepo.findByEmail('unknown@example.com');
      expect(user).toBeNull();
    });
  });

  describe('update', () => {
    it('should update user fields', async () => {
      const user = await userRepo.update('test-id', {
        full_name: 'Updated Name',
        subscription_tier: 'pro',
      });

      expect(user).toBeDefined();
    });
  });

  describe('incrementJobCount', () => {
    it('should execute without error', async () => {
      await expect(userRepo.incrementJobCount('test-id')).resolves.toBeUndefined();
    });
  });

  describe('resetMonthlyCount', () => {
    it('should execute without error', async () => {
      await expect(userRepo.resetMonthlyCount('test-id')).resolves.toBeUndefined();
    });
  });
});

describe('Job Repository', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('create', () => {
    it('should create a job record', async () => {
      const job = await jobRepo.create({
        user_id: 'user-1',
        input_filename: 'design.png',
        input_image_url: 's3://bucket/uploads/user-1/job-1/design.png',
        settings: {
          fabric_type: 'cotton',
          stitch_density: 4.0,
          max_colors: 8,
          pull_compensation_mm: 0.2,
          underlay_enabled: true,
        },
      });

      expect(job).toBeDefined();
      expect(job.status).toBe('queued');
      expect(job.input_filename).toBe('design.png');
      expect(job.user_id).toBe('user-1');
    });

    it('should accept optional bullmq_job_id', async () => {
      const job = await jobRepo.create({
        user_id: 'user-1',
        input_filename: 'test.jpg',
        input_image_url: 's3://bucket/test.jpg',
        settings: { fabric_type: 'cotton', stitch_density: 4.0, max_colors: 8, pull_compensation_mm: 0.2, underlay_enabled: true },
        bullmq_job_id: 'bull-123',
      });

      expect(job.bullmq_job_id).toBe('bull-123');
    });
  });

  describe('updateStatus', () => {
    it('should update job status', async () => {
      const job = await jobRepo.updateStatus('job-1', 'processing');
      expect(job).toBeDefined();
    });

    it('should accept extra fields', async () => {
      const job = await jobRepo.updateStatus('job-1', 'complete', {
        stitch_count: 500,
        processing_time_ms: 3000,
      } as Partial<Record<string, unknown>>);

      expect(job).toBeDefined();
    });
  });

  describe('softDelete', () => {
    it('should execute without error', async () => {
      await expect(jobRepo.softDelete('job-1')).resolves.toBeUndefined();
    });
  });
});

describe('Feedback Repository', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('create', () => {
    it('should create feedback record', async () => {
      const feedback = await feedbackRepo.create({
        job_id: 'job-1',
        user_id: 'user-1',
        rating: 5,
        notes: 'Great quality!',
      });

      expect(feedback).toBeDefined();
      expect(feedback.rating).toBe(5);
      expect(feedback.job_id).toBe('job-1');
    });

    it('should handle null notes', async () => {
      const feedback = await feedbackRepo.create({
        job_id: 'job-2',
        user_id: 'user-1',
        rating: 3,
      });

      expect(feedback.rating).toBe(3);
      expect(feedback.notes).toBeNull();
    });
  });

  describe('findByJobId', () => {
    it('should return null for unknown job', async () => {
      const feedback = await feedbackRepo.findByJobId('unknown-job');
      expect(feedback).toBeNull();
    });
  });
});
