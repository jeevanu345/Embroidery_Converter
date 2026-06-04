import type { Request, Response, NextFunction } from 'express';
import Redis from 'ioredis';
import { redisManager } from '@/services/redis';
import { RateLimitError } from '@/middleware/errorHandler';
import { logger } from '@/utils/logger';

export function createRateLimiter(limit: number, windowMs: number) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const key = req.user?.id ?? req.ip ?? 'unknown';
      const redisClient = redisManager.getCommandClient();
      const now = Date.now();
      const windowStart = now - windowMs;
      const redisKey = `ratelimit:${key}`;

      // Remove expired entries
      await redisClient.zremrangebyscore(redisKey, 0, windowStart);

      // Count current requests
      const count = await redisClient.zcount(redisKey, windowStart, now);

      if (count >= limit) {
        throw new RateLimitError('Too many requests');
      }

      // Add current request
      await redisClient.zadd(redisKey, now, `${now}-${Math.random()}`);
      await redisClient.expire(redisKey, Math.ceil(windowMs / 1000));

      next();
    } catch (err) {
      if (err instanceof RateLimitError) {
        next(err);
        return;
      }
      // If Redis fails, allow the request through
      logger.warn({ err }, 'Rate limiter Redis error, allowing request');
      next();
    }
  };
}

export const globalRateLimiter = createRateLimiter(100, 60 * 1000); // 100 req/min for authenticated users
export const publicRateLimiter = createRateLimiter(20, 60 * 1000); // 20 req/min for public endpoints
