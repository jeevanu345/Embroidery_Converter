/**
 * Seed script — creates dev test users.
 * Run: npx ts-node src/scripts/seed.ts
 */
import bcrypt from 'bcrypt';
import { v4 as uuid } from 'uuid';
import { pool } from '@/db/pool';
import { config } from '@/config';
import { logger } from '@/utils/logger';

interface SeedUser {
  email: string;
  password: string;
  fullName: string;
  tier: string;
}

const SEED_USERS: SeedUser[] = [
  { email: 'free@test.com', password: 'password123', fullName: 'Free User', tier: 'free' },
  { email: 'starter@test.com', password: 'password123', fullName: 'Starter User', tier: 'starter' },
  { email: 'pro@test.com', password: 'password123', fullName: 'Pro User', tier: 'pro' },
];

async function seed(): Promise<void> {
  if (config.isProd) {
    logger.fatal('Attempted to run seed script in production!');
    process.exit(1);
  }

  logger.info('Seeding database...');

  for (const user of SEED_USERS) {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [user.email]);
    if (existing.rows.length > 0) {
      logger.info({ email: user.email }, 'User already exists — skipping');
      continue;
    }

    const passwordHash = await bcrypt.hash(user.password, 12);

    await pool.query(
      `INSERT INTO users (id, email, password_hash, full_name, subscription_tier)
       VALUES ($1, $2, $3, $4, $5)`,
      [uuid(), user.email, passwordHash, user.fullName, user.tier]
    );

    logger.info({ email: user.email, tier: user.tier }, 'Created seed user');
  }

  logger.info('Seed complete!');
  logger.info('Test credentials:');
  for (const user of SEED_USERS) {
    logger.info(`  ${user.email} / ${user.password} (${user.tier})`);
  }

  await pool.end();
  process.exit(0);
}

seed().catch((err) => {
  logger.error({ err }, 'Seed failed');
  process.exit(1);
});
