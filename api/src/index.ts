import http from 'http';
import path from 'path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';

import { config } from '@/config';
import { logger, httpLogger } from '@/utils/logger';
import { testConnection, closePool } from '@/db/pool';
import { storage } from '@/services/storage';
import { globalErrorHandler } from '@/middleware/errorHandler';
import apiRoutes from '@/routes/index';
import { redisManager } from '@/services/redis';
import { globalRateLimiter } from '@/middleware/rateLimiter';

async function bootstrap(): Promise<void> {
  // 1. Config already validated on import

  // 2. Logger already initialized

  // 3. Test DB connection
  logger.info('Testing database connection...');
  try {
    await testConnection();
  } catch (err) {
    logger.fatal({ err }, 'Failed to connect to database. Exiting.');
    process.exit(1);
  }

  // 4. Run migrations
  logger.info('Running database migrations...');
  try {
    const { default: migrate } = await import('node-pg-migrate');
    const { default: pg } = await import('pg');

    // Read migration files from the migrations directory
    const pool = new pg.Pool({
      host: config.postgres.host,
      port: config.postgres.port,
      user: config.postgres.user,
      password: config.postgres.password,
      database: config.postgres.database,
    });

    try {
      await migrate({
        dbClient: pool,
        direction: 'up',
        dir: path.join(__dirname, 'db', 'migrations'),
        migrationsTable: 'pgmigrations',
        log: (msg: string) => logger.debug(msg),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any);
      logger.info('Database migrations completed');
    } finally {
      await pool.end();
    }
  } catch (err) {
    logger.error({ err }, 'Migration failed. Continuing anyway...');
    // Don't crash — migrations may have already run
  }

  // 5. Initialize MinIO bucket
  try {
    await storage.initialize();
    logger.info('MinIO storage initialized');
  } catch (err) {
    logger.fatal({ err }, 'Failed to initialize MinIO storage. Exiting.');
    process.exit(1);
  }

  // 6. Create Express app
  const app = express();

  // 7. Apply global middleware
  app.use(helmet({ contentSecurityPolicy: config.isDev ? false : undefined }));
  app.use(
    cors({
      origin: config.frontendUrl,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(cookieParser());
  app.use(compression());
  
  // Special handling for Stripe webhook (needs raw body)
  app.use('/api/billing/webhook', express.raw({ type: 'application/json' }));
  
  app.use((req, res, next) => {
    if (req.originalUrl === '/api/billing/webhook') {
      return next();
    }
    express.json({ limit: '1mb' })(req, res, next);
  });
  
  app.use(httpLogger);

  // Rate limiter on API routes
  app.use('/api', globalRateLimiter);

  // 8. Mount API routes
  app.use('/api', apiRoutes);

  // 9. Health check
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      uptime: process.uptime(),
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // 10. 404 handler
  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      data: null,
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
  });

  // 11. Global error handler
  app.use(globalErrorHandler);

  // 12. Start server
  const server = http.createServer(app);

  server.listen(config.port, () => {
    logger.info(
      {
        port: config.port,
        env: config.nodeEnv,
        frontendUrl: config.frontendUrl,
      },
      '✨ Embroidery AI API server started'
    );
  });

  // 13. Graceful shutdown
  function gracefulShutdown(signal: string): void {
    logger.info({ signal }, 'Received shutdown signal');

    server.close(async () => {
      logger.info('HTTP server closed');
      await closePool();
      await redisManager.closeAll();

      // Give any pending operations time to finish
      setTimeout(() => {
        logger.info('Shutdown complete');
        process.exit(0);
      }, 1000);
    });

    // Force exit after 15 seconds
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 15000);
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Failed to bootstrap server');
  process.exit(1);
});
