import { query, pool } from '@/db/pool';
import type { Pool, PoolClient } from 'pg';
import type { Job, CreateJobInput, JobStatus, JobSettings, ThreadColor } from '@/types';

/** Columns that may be dynamically set in UPDATE statements. */
const JOB_UPDATABLE_COLUMNS = new Set([
  'status', 'input_filename', 'input_image_url', 'output_dst_url',
  'output_preview_url', 'settings', 'stitch_count', 'thread_colors',
  'estimated_sew_time_minutes', 'processing_time_ms', 'error_message',
  'bullmq_job_id', 'completed_at',
]);

export async function create(data: CreateJobInput, client: Pool | PoolClient = pool): Promise<Job> {
  const result = await client.query(
    `INSERT INTO jobs (user_id, input_filename, input_image_url, settings, status, bullmq_job_id)
     VALUES ($1, $2, $3, $4, 'queued', $5)
     RETURNING *`,
    [data.user_id, data.input_filename, data.input_image_url, JSON.stringify(data.settings), data.bullmq_job_id ?? null]
  );
  const job = result.rows[0];
  if (!job) throw new Error('Failed to create job');
  return job;
}

export async function findById(id: string): Promise<Job | null> {
  const rows = await query<Job>(
    'SELECT * FROM jobs WHERE id = $1',
    [id]
  );
  return rows[0] ?? null;
}

export async function findByIdAndUserId(id: string, userId: string): Promise<Job | null> {
  const rows = await query<Job>(
    'SELECT * FROM jobs WHERE id = $1 AND user_id = $2 AND status != $3',
    [id, userId, 'deleted']
  );
  return rows[0] ?? null;
}

export async function findByUserId(
  userId: string,
  cursor: string | null,
  limit: number,
  status?: JobStatus
): Promise<{ jobs: Job[]; nextCursor: string | null }> {
  const params: unknown[] = [userId];
  let paramIndex = 2;

  let whereClause = 'user_id = $1 AND status != $' + paramIndex;
  params.push('deleted');
  paramIndex++;

  if (status) {
    whereClause += ' AND status = $' + paramIndex;
    params.push(status);
    paramIndex++;
  }

  if (cursor) {
    whereClause += ` AND (created_at, id) < ($${paramIndex}, $${paramIndex + 1})`;
    // cursor format: "timestamp::id"
    const [ts, cid] = cursor.split('::');
    params.push(ts ?? cursor);
    params.push(cid ?? cursor);
    paramIndex += 2;
  }

  const rows = await query<Job>(
    `SELECT * FROM jobs
     WHERE ${whereClause}
     ORDER BY created_at DESC, id DESC
     LIMIT $${paramIndex}`,
    [...params, limit + 1]
  );

  const hasMore = rows.length > limit;
  const jobs = rows.slice(0, limit);

  let nextCursor: string | null = null;
  if (hasMore && jobs.length > 0) {
    const lastJob = jobs[jobs.length - 1];
    if (lastJob) {
      nextCursor = `${lastJob.created_at}::${lastJob.id}`;
    }
  }

  return { jobs, nextCursor };
}

export async function updateStatus(
  id: string,
  status: JobStatus,
  extra?: Partial<Job>,
  client: Pool | PoolClient = pool
): Promise<Job> {
  const setClauses: string[] = ['status = $2', 'updated_at = NOW()'];
  const values: unknown[] = [id, status];
  let paramIndex = 3;

  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined) {
        if (!JOB_UPDATABLE_COLUMNS.has(key)) {
          throw new Error(`Invalid update column: ${key}`);
        }
        setClauses.push(`${key} = $${paramIndex}`);
        values.push(key === 'settings' || key === 'thread_colors' ? JSON.stringify(value) : value);
        paramIndex++;
      }
    }
  }

  const result = await client.query(
    `UPDATE jobs SET ${setClauses.join(', ')}
     WHERE id = $1
     RETURNING *`,
    values
  );
  const job = result.rows[0];
  if (!job) throw new Error('Job not found');
  return job;
}

export async function softDelete(id: string): Promise<void> {
  await query(
    `UPDATE jobs SET status = 'deleted', updated_at = NOW() WHERE id = $1`,
    [id]
  );
}
