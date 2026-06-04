import { Router } from 'express';
import { z } from 'zod';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { Readable } from 'stream';

import { config } from '@/config';
import { requireAuth } from '@/middleware/auth';
import { quotaCheck } from '@/middleware/quotaCheck';
import { validate } from '@/middleware/validate';
import { JobService } from '@/services/JobService';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendSuccess, sendError } from '@/utils/apiResponse';
import { ValidationError } from '@/middleware/errorHandler';
import type { JobStatus } from '@/types';

const router = Router();

// Multer setup
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new ValidationError('Invalid file type. Only PNG and JPEG are allowed.'));
    }
  },
});

// Zod schemas
const createJobSettingsSchema = z.object({
  fabric_type: z.string().default('cotton'),
  stitch_density: z.coerce.number().min(3.0).max(6.0).default(4.0),
  max_colors: z.coerce.number().int().min(1).max(16).default(8),
  pull_compensation_mm: z.coerce.number().min(0.0).max(0.5).default(0.2),
  underlay_enabled: z.coerce.boolean().default(true),
});

const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  notes: z.string().max(2000).optional(),
});

// POST /api/jobs/ - Create a new digitize job
router.post(
  '/',
  requireAuth,
  quotaCheck,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ValidationError('No image file provided');
    }

    // Parse settings from multipart form
    let settings = {
      fabric_type: 'cotton',
      stitch_density: 4.0,
      max_colors: 8,
      pull_compensation_mm: 0.2,
      underlay_enabled: true,
    };

    if (req.body.settings) {
      try {
        const parsed = JSON.parse(req.body.settings);
        settings = createJobSettingsSchema.parse(parsed);
      } catch {
        // Use defaults if settings are invalid
      }
    } else {
      // Parse individual fields if provided
      settings = createJobSettingsSchema.parse(req.body);
    }

    const job = await JobService.createJob(
      req.user!.id,
      req.file.originalname,
      req.file.buffer,
      req.file.mimetype,
      settings
    );

    sendSuccess(
      res,
      {
        jobId: job.id,
        status: 'queued',
        estimatedWaitSeconds: 30,
      },
      201
    );
  })
);

// GET /api/jobs/ - List user's jobs
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : null;
    const limit = Math.min(Math.max(1, parseInt(String(req.query.limit ?? '20'), 10) || 20), 50);
    const status = req.query.status as JobStatus | undefined;

    const result = await JobService.listJobs(req.user!.id, cursor, limit, status);
    sendSuccess(res, result);
  })
);

// GET /api/jobs/:jobId - Get single job
router.get(
  '/:jobId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const job = await JobService.getJob(req.params['jobId'] as string, req.user!.id);
    sendSuccess(res, { job });
  })
);

// GET /api/jobs/:jobId/stream - SSE endpoint
router.get(
  '/:jobId/stream',
  requireAuth,
  asyncHandler(async (req, res) => {
    await JobService.streamJobProgress(req.params['jobId'] as string, req.user!.id, req, res);
  })
);

// GET /api/jobs/:jobId/download - Get presigned download URL
router.get(
  '/:jobId/download',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await JobService.getDownloadUrl(req.params['jobId'] as string, req.user!.id);
    sendSuccess(res, data);
  })
);

// DELETE /api/jobs/:jobId - Soft delete job
router.delete(
  '/:jobId',
  requireAuth,
  asyncHandler(async (req, res) => {
    await JobService.deleteJob(req.params['jobId'] as string, req.user!.id);

    sendSuccess(res, { message: 'Job deleted' });
  })
);

// POST /api/jobs/:jobId/feedback - Submit feedback
router.post(
  '/:jobId/feedback',
  requireAuth,
  validate(feedbackSchema),
  asyncHandler(async (req, res) => {
    const { rating, notes } = req.body as { rating: number; notes?: string };
    const feedback = await JobService.submitFeedback(
      req.params['jobId'] as string,
      req.user!.id,
      rating,
      notes
    );

    sendSuccess(res, { feedback }, 201);
  })
);

export default router;
