import { v4 as uuidv4 } from 'uuid';
import { config } from '@/config';
import * as jobRepo from '@/db/repositories/jobRepo';
import * as userRepo from '@/db/repositories/userRepo';
import * as feedbackRepo from '@/db/repositories/feedbackRepo';
import { storage } from '@/services/storage';
import { getClient } from '@/db/pool';
import { enqueueJob } from '@/queue/producer';
import { NotFoundError, ValidationError } from '@/middleware/errorHandler';
import { logger } from '@/utils/logger';
import { redisManager } from '@/services/redis';
import type { Job, JobStatus, JobSettings } from '@/types';
import type { Response, Request } from 'express';

export class JobService {
  public static async createJob(userId: string, filename: string, fileBuffer: Buffer, mimetype: string, settings: JobSettings) {
    const jobId = uuidv4();
    const inputKey = `uploads/${userId}/${jobId}/${filename}`;
    
    // Upload input image to MinIO
    await storage.uploadFile(inputKey, fileBuffer, mimetype);
    const inputImageUrl = `s3://${config.minio.bucket}/${inputKey}`;

    // Wrap creation in transaction
    const client = await getClient();
    let job;
    try {
      await client.query('BEGIN');

      job = await jobRepo.create({
        user_id: userId,
        input_filename: filename,
        input_image_url: inputImageUrl,
        settings,
      }, client);

      await userRepo.incrementJobCount(userId, client);

      const bullJob = await enqueueJob({
        jobId: job.id,
        userId,
        imageUrl: inputImageUrl,
        inputKey,
        settings,
      });

      await jobRepo.updateStatus(job.id, 'queued', {
        bullmq_job_id: bullJob.id,
      } as Partial<typeof job>, client);

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      storage.deleteFile(inputKey).catch(e => {
        logger.error({ err: e, inputKey }, 'Failed to cleanup orphan upload after tx rollback');
      });
      throw err;
    } finally {
      client.release();
    }

    return job;
  }

  public static async listJobs(userId: string, cursor: string | null, limit: number, status?: JobStatus) {
    return jobRepo.findByUserId(userId, cursor, limit, status);
  }

  public static async getJob(jobId: string, userId: string) {
    const job = await jobRepo.findByIdAndUserId(jobId, userId);
    if (!job) throw new NotFoundError('Job not found');
    return job;
  }

  public static async streamJobProgress(jobId: string, userId: string, req: Request, res: Response) {
    const job = await jobRepo.findByIdAndUserId(jobId, userId);
    if (!job) throw new NotFoundError('Job not found');

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    res.write(`data: ${JSON.stringify({ type: 'connected', jobId })}\n\n`);

    const channel = `job:${jobId}:progress`;
    const heartbeatInterval = setInterval(() => {
      res.write(`: heartbeat\n\n`);
    }, 15000);

    let isCleanedUp = false;

    const cleanup = (): void => {
      if (isCleanedUp) return;
      isCleanedUp = true;
      clearInterval(heartbeatInterval);
      redisManager.unsubscribe(channel, listener).catch(err => {
        logger.error({ err, jobId }, 'Failed to unsubscribe from Redis channel');
      });
      res.end();
    };

    const messageHandler = (message: string): void => {
      try {
        const data = JSON.parse(message);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
        if (data.type === 'result' || data.type === 'error') {
          cleanup();
        }
      } catch {
        logger.warn({ jobId }, 'Invalid SSE message received');
      }
    };

    const listener = (_ch: string, message: string): void => {
      if (_ch === channel) {
        messageHandler(message);
      }
    };

    redisManager.subscribe(channel, listener).catch(err => {
      logger.error({ err, jobId }, 'Failed to subscribe to Redis channel');
      res.write(`data: ${JSON.stringify({ type: 'error', message: 'Failed to subscribe' })}\n\n`);
      cleanup();
    });

    req.on('close', () => cleanup());
  }

  public static async getDownloadUrl(jobId: string, userId: string) {
    const job = await this.getJob(jobId, userId);
    if (job.status !== 'complete') throw new ValidationError('Job is not yet complete');
    if (!job.output_dst_url) throw new NotFoundError('DST file not found');

    const urlParts = job.output_dst_url.replace('s3://', '').split('/');
    const key = urlParts.slice(1).join('/');

    const presignedUrl = await storage.getPresignedUrl(key!, 300);

    return {
      url: presignedUrl,
      filename: `${job.input_filename?.replace(/\.[^.]+$/, '') ?? 'design'}.dst`,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };
  }

  public static async deleteJob(jobId: string, userId: string) {
    const job = await this.getJob(jobId, userId);

    try {
      if (job.input_image_url) {
        const key = job.input_image_url.replace(`s3://${config.minio.bucket}/`, '');
        await storage.deleteFile(key);
      }
      if (job.output_dst_url) {
        const key = job.output_dst_url.replace(`s3://${config.minio.bucket}/`, '');
        await storage.deleteFile(key);
      }
      if (job.output_preview_url) {
        const key = job.output_preview_url.replace(`s3://${config.minio.bucket}/`, '');
        await storage.deleteFile(key);
      }
    } catch (err) {
      logger.warn({ err, jobId: job.id }, 'Failed to delete job files');
    }

    await jobRepo.softDelete(job.id);
  }

  public static async submitFeedback(jobId: string, userId: string, rating: number, notes?: string) {
    const job = await this.getJob(jobId, userId);
    if (job.status !== 'complete') throw new ValidationError('Can only give feedback on completed jobs');

    return feedbackRepo.create({
      job_id: job.id,
      user_id: userId,
      rating,
      notes,
    });
  }
}
