-- Up Migration
CREATE INDEX idx_jobs_queued ON jobs (status) WHERE status = 'queued';
CREATE INDEX idx_jobs_user_status ON jobs (user_id, status);

-- Down Migration
DROP INDEX IF EXISTS idx_jobs_queued;
DROP INDEX IF EXISTS idx_jobs_user_status;
