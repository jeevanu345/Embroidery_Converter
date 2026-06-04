import Redis from 'ioredis';
import { config } from '@/config';
import { logger } from '@/utils/logger';

class RedisManager {
  private commandClient: Redis | null = null;
  private subscriberClient: Redis | null = null;
  private channelCounts = new Map<string, number>();

  /**
   * Get the singleton Redis client for standard commands (GET, SET, etc).
   */
  getCommandClient(): Redis {
    if (!this.commandClient) {
      this.commandClient = new Redis(config.redis.url, {
        maxRetriesPerRequest: 3,
        retryStrategy: (times) => Math.min(times * 50, 2000),
      });
      this.commandClient.on('error', (err) => logger.error({ err }, 'Redis command client error'));
    }
    return this.commandClient;
  }

  /**
   * Get the singleton Redis client for pub/sub subscriptions (SSE events).
   * Once a client calls SUBSCRIBE, it cannot execute standard commands.
   */
  getSubscriberClient(): Redis {
    if (!this.subscriberClient) {
      this.subscriberClient = new Redis(config.redis.url, {
        maxRetriesPerRequest: 3,
        retryStrategy: (times) => Math.min(times * 50, 2000),
      });
      this.subscriberClient.on('error', (err) => logger.error({ err }, 'Redis subscriber client error'));
    }
    return this.subscriberClient;
  }

  /**
   * Subscribe to a channel using the shared subscriber client.
   * Handles reference counting to avoid redundant SUBSCRIBE commands.
   */
  async subscribe(channel: string, listener: (ch: string, msg: string) => void): Promise<void> {
    const client = this.getSubscriberClient();
    client.on('message', listener);
    
    const count = this.channelCounts.get(channel) || 0;
    this.channelCounts.set(channel, count + 1);
    
    if (count === 0) {
      await client.subscribe(channel);
    }
  }

  /**
   * Unsubscribe from a channel and remove the listener.
   * Only issues UNSUBSCRIBE when the last listener is removed.
   */
  async unsubscribe(channel: string, listener: (ch: string, msg: string) => void): Promise<void> {
    if (!this.subscriberClient) return;
    const client = this.subscriberClient;
    
    client.removeListener('message', listener);
    
    const count = this.channelCounts.get(channel) || 0;
    if (count > 0) {
      this.channelCounts.set(channel, count - 1);
      if (count === 1) {
        await client.unsubscribe(channel);
      }
    }
  }

  async closeAll(): Promise<void> {
    const promises: Promise<void | 'OK'>[] = [];
    if (this.commandClient) {
      promises.push(this.commandClient.quit());
    }
    if (this.subscriberClient) {
      promises.push(this.subscriberClient.quit());
    }
    await Promise.all(promises);
    this.commandClient = null;
    this.subscriberClient = null;
    logger.info('Redis connections closed');
  }
}

export const redisManager = new RedisManager();
