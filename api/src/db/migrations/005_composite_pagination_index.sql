-- 005_composite_pagination_index.sql

-- Index to optimize the common pagination query in jobRepo.ts:
-- SELECT * FROM jobs WHERE user_id = $1 AND status != 'deleted' ORDER BY created_at DESC, id DESC
CREATE INDEX IF NOT EXISTS idx_jobs_pagination 
ON jobs (user_id, created_at DESC, id DESC);
