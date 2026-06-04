-- 002_create_jobs.sql

CREATE TABLE IF NOT EXISTS jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'queued', 'processing', 'complete', 'failed', 'deleted')),
    input_filename VARCHAR(500),
    input_image_url TEXT,
    output_dst_url TEXT,
    output_preview_url TEXT,
    settings JSONB NOT NULL DEFAULT '{}',
    stitch_count INTEGER,
    thread_colors JSONB,
    estimated_sew_time_minutes NUMERIC(8,2),
    processing_time_ms INTEGER,
    error_message TEXT,
    bullmq_job_id VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_jobs_user_id ON jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_user_status ON jobs(user_id, status);
