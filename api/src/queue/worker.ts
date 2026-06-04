import { Worker, Job as BullJob } from 'bullmq';
import Redis from 'ioredis';

import { config } from '@/config';
import { logger } from '@/utils/logger';
import { storage } from '@/services/storage';
import { digitizerClient } from '@/services/digitizerClient';
import * as jobRepo from '@/db/repositories/jobRepo';
import { query } from '@/db/pool';
import type { DigitizeJobPayload } from '@/queue/producer';
import type { Job, ProgressEvent } from '@/types';
import { redisManager } from '@/services/redis';

// Use shared command client for publishing
const redis = redisManager.getCommandClient();

function publishProgress(jobId: string, event: ProgressEvent): void {
  redis.publish(`job:${jobId}:progress`, JSON.stringify(event));
}


async function processJob(bullJob: BullJob<DigitizeJobPayload>): Promise<void> {
  const { jobId, userId, inputKey, settings } = bullJob.data;
  const log = logger.child({ jobId, userId });

  log.info('Processing job');

  // Idempotency check
  try {
    const rows = await query<Job>('SELECT status FROM jobs WHERE id = $1', [jobId]);
    const jobStatus = rows[0]?.status;
    if (jobStatus === 'complete' || jobStatus === 'processing') {
      log.info({ jobStatus }, 'Job already processed or in progress, skipping');
      return;
    }
  } catch (err) {
    log.error({ err }, 'Failed to check job status');
  }

  try {
    // Update status to processing
    await jobRepo.updateStatus(jobId, 'processing');
    publishProgress(jobId, {
      stage: 'starting',
      progress: 0,
      message: 'Job started',
    });

    // Download image from MinIO
    publishProgress(jobId, {
      stage: 'downloading',
      progress: 5,
      message: 'Downloading image...',
    });

    log.info('Downloading image from MinIO');
    const imageBuffer = await storage.downloadFile(inputKey);
    log.info({ size: imageBuffer.length }, 'Image downloaded');

    // Extract filename from key
    const filename = inputKey.split('/').pop() ?? 'image.png';

    // Call digitizer with progress streaming
    publishProgress(jobId, {
      stage: 'digitizing',
      progress: 10,
      message: 'Starting AI digitizer...',
    });

    log.info('Calling digitizer microservice');

    const result = await digitizerClient.callDigitizerStream(
      imageBuffer,
      filename,
      settings,
      (event) => {
        publishProgress(jobId, {
          stage: event.stage,
          progress: 10 + Math.floor(event.progress * 0.85), // Map 0-100 to 10-95
          message: event.message,
        });
      }
    );

    log.info(
      { stitchCount: result.stitchCount, processingTimeMs: result.processingTimeMs },
      'Digitizer completed successfully'
    );

    // Upload results to MinIO
    publishProgress(jobId, {
      stage: 'uploading',
      progress: 95,
      message: 'Uploading results...',
    });

    const dstBuffer = Buffer.from(result.dstBase64, 'base64');
    const previewBuffer = Buffer.from(result.previewBase64, 'base64');

    const dstKey = `outputs/dst/${userId}/${jobId}/design.dst`;
    const previewKey = `outputs/preview/${userId}/${jobId}/preview.png`;

    await storage.uploadFile(dstKey, dstBuffer, 'application/octet-stream');
    await storage.uploadFile(previewKey, previewBuffer, 'image/png');

    const outputDstUrl = `s3://${config.minio.bucket}/${dstKey}`;
    const outputPreviewUrl = `s3://${config.minio.bucket}/${previewKey}`;

    // Update job in DB
    await jobRepo.updateStatus(jobId, 'complete', {
      output_dst_url: outputDstUrl,
      output_preview_url: outputPreviewUrl,
      stitch_count: result.stitchCount,
      thread_colors: result.threadColors,
      estimated_sew_time_minutes: result.estimatedSewTimeMinutes,
      processing_time_ms: result.processingTimeMs,
      completed_at: new Date().toISOString(),
    });

    // Publish final result via Redis
    publishProgress(jobId, {
      stage: 'complete',
      progress: 100,
      message: 'Job completed successfully',
    });

    redis.publish(
      `job:${jobId}:progress`,
      JSON.stringify({
        type: 'result',
        jobId,
        stitchCount: result.stitchCount,
        threadColors: result.threadColors,
        estimatedSewTimeMinutes: result.estimatedSewTimeMinutes,
        processingTimeMs: result.processingTimeMs,
        previewUrl: outputPreviewUrl,
        dstUrl: outputDstUrl,
      })
    );

    log.info('Job completed successfully');
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    log.error({ err }, 'Job processing failed');

    // Update job as failed
    await jobRepo.updateStatus(jobId, 'failed', {
      error_message: errorMessage,
    });

    // Publish error event
    redis.publish(
      `job:${jobId}:progress`,
      JSON.stringify({
        type: 'error',
        jobId,
        message: errorMessage,
      })
    );

    publishProgress(jobId, {
      stage: 'error',
      progress: 0,
      message: `Failed: ${errorMessage}`,
    });

    throw err; // Re-throw for BullMQ retry
  }
}

// Create worker
const worker = new Worker<DigitizeJobPayload>(
  'digitize',
  processJob,
  {
    connection: {
      host: config.redis.host,
      port: config.redis.port,
    },
    concurrency: 2,
    stalledInterval: 30000, // 30 seconds
    maxStalledCount: 3,
    lockDuration: 300000, // 5 minutes
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 50 },
  }
);

worker.on('completed', (job) => {
  logger.info({ jobId: job.id }, 'Worker job completed');
});

worker.on('failed', (job, err) => {
  logger.error({ jobId: job?.id, err }, 'Worker job failed');
});

worker.on('error', (err) => {
  logger.error({ err }, 'Worker error');
});

// Graceful shutdown
async function shutdown(): Promise<void> {
  logger.info('Worker shutting down...');
  await worker.close();
  await redisManager.closeAll();
  logger.info('Worker shutdown complete');
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

logger.info('BullMQ worker started, waiting for jobs...');
