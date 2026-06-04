import { Pool, PoolClient } from 'pg';
import { config } from '@/config';
import { logger } from '@/utils/logger';

export const pool = new Pool({
  host: config.postgres.host,
  port: config.postgres.port,
  user: config.postgres.user,
  password: config.postgres.password,
  database: config.postgres.database,
  max: parseInt(process.env.DB_POOL_MAX || '20', 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err: Error) => {
  logger.error({ err }, 'Unexpected error on idle PostgreSQL client');
});

pool.on('connect', () => {
  logger.debug('New PostgreSQL client connected');
});

export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const start = Date.now();
  try {
    const result = await pool.query(sql, params);
    const duration = Date.now() - start;
    if (duration > 100) {
      logger.warn({ duration, sql: sql.substring(0, 100) }, 'Slow query');
    }
    return result.rows as unknown as T[];
  } catch (err) {
    logger.error({ err, sql: sql.substring(0, 200) }, 'Database query error');
    throw err;
  }
}

export async function getClient(): Promise<PoolClient> {
  return pool.connect();
}

export async function testConnection(): Promise<void> {
  try {
    await pool.query('SELECT 1');
    logger.info('Database connection established successfully');
  } catch (err) {
    logger.fatal({ err }, 'Failed to connect to PostgreSQL database');
    throw new Error('Database connection failed. Is PostgreSQL running?');
  }
}

export async function closePool(): Promise<void> {
  logger.info('Closing database connection pool...');
  await pool.end();
  logger.info('Database connection pool closed');
}
