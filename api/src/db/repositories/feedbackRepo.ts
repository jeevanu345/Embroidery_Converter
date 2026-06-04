import { query } from '@/db/pool';
import type { Feedback, CreateFeedbackInput } from '@/types';

export async function create(data: CreateFeedbackInput): Promise<Feedback> {
  const rows = await query<Feedback>(
    `INSERT INTO feedback (job_id, user_id, rating, notes)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (job_id, user_id) DO UPDATE
     SET rating = $3, notes = $4, created_at = NOW()
     RETURNING *`,
    [data.job_id, data.user_id, data.rating, data.notes ?? null]
  );
  const feedback = rows[0];
  if (!feedback) throw new Error('Failed to create feedback');
  return feedback;
}

export async function findByJobId(jobId: string): Promise<Feedback | null> {
  const rows = await query<Feedback>(
    'SELECT * FROM feedback WHERE job_id = $1',
    [jobId]
  );
  return rows[0] ?? null;
}
