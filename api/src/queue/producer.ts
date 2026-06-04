import { Queue, Job as BullJob } from 'bullmq';
import { config } from '@/config';
import { logger } from '@/utils/logger';
import type { JobSettings } from '@/types';

export interface DigitizeJobPayload {
  jobId: string;
  userId: string;
  imageUrl: string;
  inputKey: string;
  settings: JobSettings;
}

let queue: Queue<DigitizeJobPayload> | null = null;

function getQueue(): Queue<DigitizeJobPayload> {
  if (!queue) {
    queue = new Queue<DigitizeJobPayload>('digitize', {
      connection: {
        host: config.redis.host,
        port: config.redis.port,
      },
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 30000,
        },
      },
    });
    logger.info('BullMQ queue initialized');
  }
  return queue;
}

export async function enqueueJob(payload: DigitizeJobPayload): Promise<BullJob<DigitizeJobPayload>> {
  const q = getQueue();
  const job = await q.add('digitize-image', payload, {
    jobId: payload.jobId,
  });
  logger.info({ jobId: payload.jobId }, 'Job enqueued');
  return job;
}

export async function closeQueue(): Promise<void> {
  if (queue) {
    await queue.close();
    logger.info('BullMQ queue closed');
  }
}
