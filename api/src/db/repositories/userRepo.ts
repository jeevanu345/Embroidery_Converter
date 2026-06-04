import { query, pool } from '@/db/pool';
import type { Pool, PoolClient } from 'pg';
import type { User, CreateUserInput, UpdateUserInput } from '@/types';

/** Columns that may be dynamically set in UPDATE statements. */
const USER_UPDATABLE_COLUMNS = new Set([
  'email', 'password_hash', 'full_name', 'subscription_tier',
  'stripe_customer_id', 'monthly_job_count', 'monthly_job_reset_date',
  'is_active', 'is_verified',
]);

export async function findById(id: string): Promise<User | null> {
  const rows = await query<User>(
    'SELECT * FROM users WHERE id = $1',
    [id]
  );
  return rows[0] ?? null;
}

export async function findByStripeCustomerId(customerId: string): Promise<User | null> {
  const rows = await query<User>(
    'SELECT * FROM users WHERE stripe_customer_id = $1',
    [customerId]
  );
  return rows[0] || null;
}

export async function findByEmail(email: string): Promise<User | null> {
  const rows = await query<User>(
    'SELECT * FROM users WHERE email = $1',
    [email]
  );
  return rows[0] ?? null;
}

export async function create(data: CreateUserInput): Promise<User> {
  const rows = await query<User>(
    `INSERT INTO users (email, password_hash, full_name)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [data.email, data.password_hash, data.full_name]
  );
  const user = rows[0];
  if (!user) throw new Error('Failed to create user');
  return user;
}

export async function update(id: string, data: Partial<UpdateUserInput>): Promise<User> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      if (!USER_UPDATABLE_COLUMNS.has(key)) {
        throw new Error(`Invalid update column: ${key}`);
      }
      fields.push(`${key} = $${paramIndex}`);
      values.push(value);
      paramIndex++;
    }
  }

  if (fields.length === 0) {
    const user = await findById(id);
    if (!user) throw new Error('User not found');
    return user;
  }

  values.push(id);
  const rows = await query<User>(
    `UPDATE users SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${paramIndex}
     RETURNING *`,
    values
  );
  const user = rows[0];
  if (!user) throw new Error('User not found');
  return user;
}

export async function incrementJobCount(id: string, client: Pool | PoolClient = pool): Promise<void> {
  await client.query(
    'UPDATE users SET monthly_job_count = monthly_job_count + 1, updated_at = NOW() WHERE id = $1',
    [id]
  );
}

export async function resetMonthlyCount(id: string): Promise<void> {
  await query(
    `UPDATE users SET monthly_job_count = 0, monthly_job_reset_date = CURRENT_DATE, updated_at = NOW()
     WHERE id = $1`,
    [id]
  );
}

export async function deactivate(id: string): Promise<void> {
  await query('UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1', [id]);
}
