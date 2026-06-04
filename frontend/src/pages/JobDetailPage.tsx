import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getJob, getJobDownloadUrl, submitFeedback } from '@/api/jobs';
import Badge from '@/components/ui/Badge';
import ProgressBar from '@/components/ui/ProgressBar';
import ThreadSwatch from '@/components/jobs/ThreadSwatch';
import { formatRelativeTime, formatNumber, formatSewTime, formatProcessingTime } from '@/utils/format';
import type { JobStatus } from '@/types';

export default function JobDetailPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  const { data: job, isLoading, error } = useQuery({
    queryKey: ['job', jobId],
    queryFn: () => getJob(jobId!),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const j = query.state.data;
      if (j && (j.status === 'processing' || j.status === 'pending' || j.status === 'queued')) {
        return 3000;
      }
      return false;
    },
  });

  async function handleDownload() {
    if (!job) return;
    try {
      const data = await getJobDownloadUrl(job.id);
      const a = document.createElement('a');
      a.href = data.url;
      a.download = data.filename;
      a.click();
    } catch {}
  }

  async function handleSubmitFeedback() {
    if (!job || rating === 0) return;
    setSubmitting(true);
    try {
      await submitFeedback(job.id, rating, notes || undefined);
      setFeedbackSubmitted(true);
    } catch {} finally {
      setSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto flex justify-center py-20">
        <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="max-w-4xl mx-auto text-center py-20">
        <p className="text-muted">Job not found.</p>
        <button onClick={() => navigate('/jobs')} className="text-accent hover:underline mt-2 text-sm">
          Back to jobs
        </button>
      </div>
    );
  }

  const statusLabel = job.status.charAt(0).toUpperCase() + job.status.slice(1);

  return (
    <div className="max-w-4xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted mb-6">
        <button onClick={() => navigate('/jobs')} className="hover:text-white transition-colors">
          ← Job History
        </button>
        <span>/</span>
        <span className="text-white truncate">{job.input_filename || 'Untitled'}</span>
      </div>

      {/* Main content */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left: Preview + Stats */}
        <div className="lg:col-span-2 space-y-6">
          {/* Preview */}
          <div className="bg-surface border border-border-subtle rounded-xl overflow-hidden">
            {job.output_preview_url ? (
              <img
                src={job.output_preview_url}
                alt={job.input_filename || 'Preview'}
                className="w-full h-auto max-h-96 object-contain p-6"
              />
            ) : (
              <div className="aspect-video bg-elevated flex items-center justify-center">
                {job.status === 'processing' ? (
                  <div className="text-center">
                    <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full mx-auto mb-2" />
                    <p className="text-sm text-muted">Processing...</p>
                  </div>
                ) : (
                  <p className="text-muted">No preview available</p>
                )}
              </div>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard label="Stitches" value={job.stitch_count != null ? formatNumber(job.stitch_count) : '—'} />
            <StatCard label="Colors" value={job.thread_colors?.length != null ? String(job.thread_colors.length) : '—'} />
            <StatCard label="Sew Time" value={job.estimated_sew_time_minutes != null ? formatSewTime(job.estimated_sew_time_minutes) : '—'} />
            <StatCard label="Process Time" value={job.processing_time_ms != null ? formatProcessingTime(job.processing_time_ms) : '—'} />
          </div>

          {/* Processing progress */}
          {(job.status === 'processing' || job.status === 'queued' || job.status === 'pending') && (
            <div className="bg-surface border border-border-subtle rounded-xl p-6">
              <ProgressBar progress={job.status === 'processing' ? 50 : job.status === 'queued' ? 10 : 2} size="lg" />
              <p className="text-sm text-muted mt-2 text-center capitalize">{job.status}...</p>
            </div>
          )}
        </div>

        {/* Right: Info sidebar */}
        <div className="space-y-6">
          {/* Job Info */}
          <div className="bg-surface border border-border-subtle rounded-xl p-5 space-y-3">
            <div>
              <p className="text-xs text-muted mb-0.5">Status</p>
              <Badge variant={job.status as JobStatus}>{statusLabel}</Badge>
            </div>
            <div>
              <p className="text-xs text-muted mb-0.5">File</p>
              <p className="text-sm truncate">{job.input_filename || 'Untitled'}</p>
            </div>
            <div>
              <p className="text-xs text-muted mb-0.5">Created</p>
              <p className="text-sm">{formatRelativeTime(job.created_at)}</p>
            </div>
            {job.completed_at && (
              <div>
                <p className="text-xs text-muted mb-0.5">Completed</p>
                <p className="text-sm">{formatRelativeTime(job.completed_at)}</p>
              </div>
            )}
            {job.error_message && (
              <div className="bg-danger/5 border border-danger/20 rounded-lg p-3">
                <p className="text-xs text-danger">{job.error_message}</p>
              </div>
            )}
          </div>

          {/* Settings */}
          <div className="bg-surface border border-border-subtle rounded-xl p-5 space-y-2">
            <p className="text-xs text-muted font-medium uppercase tracking-wider">Settings</p>
            <SettingRow label="Fabric" value={job.settings.fabric_type} />
            <SettingRow label="Density" value={String(job.settings.stitch_density)} />
            <SettingRow label="Max Colors" value={String(job.settings.max_colors)} />
            <SettingRow label="Pull Comp." value={`${job.settings.pull_compensation_mm}mm`} />
            <SettingRow label="Underlay" value={job.settings.underlay_enabled ? 'Yes' : 'No'} />
          </div>

          {/* Thread Colors */}
          {job.thread_colors && job.thread_colors.length > 0 && (
            <div className="bg-surface border border-border-subtle rounded-xl p-5 space-y-2">
              <p className="text-xs text-muted font-medium uppercase tracking-wider">Thread Colors</p>
              <ThreadSwatch colors={job.thread_colors} maxDisplay={12} />
            </div>
          )}

          {/* Download */}
          {job.status === 'complete' && (
            <button
              onClick={handleDownload}
              className="w-full bg-accent hover:bg-accent-light text-black font-bold rounded-xl py-3 transition-colors"
            >
              Download DST File
            </button>
          )}

          {/* Feedback */}
          {job.status === 'complete' && !feedbackSubmitted && (
            <div className="bg-surface border border-border-subtle rounded-xl p-5 space-y-3">
              <p className="text-sm font-medium">Rate this result</p>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoveredRating(star)}
                    onMouseLeave={() => setHoveredRating(0)}
                    className="text-2xl transition-colors"
                  >
                    {star <= (hoveredRating || rating) ? '★' : '☆'}
                  </button>
                ))}
              </div>
              {rating > 0 && (
                <>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional notes..."
                    rows={2}
                    className="w-full bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-sm text-white placeholder:text-muted/50 focus:outline-none focus:border-accent resize-none"
                  />
                  <button
                    onClick={handleSubmitFeedback}
                    disabled={submitting || rating === 0}
                    className="w-full bg-accent/10 hover:bg-accent/20 text-accent font-medium rounded-lg py-2 text-sm transition-colors disabled:opacity-50"
                  >
                    {submitting ? 'Submitting...' : 'Submit Feedback'}
                  </button>
                </>
              )}
            </div>
          )}
          {feedbackSubmitted && (
            <div className="bg-surface border border-border-subtle rounded-xl p-5">
              <p className="text-sm text-success">✓ Feedback submitted — thank you!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface border border-border-subtle rounded-xl p-4 text-center">
      <p className="text-2xl font-bold text-accent">{value}</p>
      <p className="text-xs text-muted mt-1">{label}</p>
    </div>
  );
}

function SettingRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-sm capitalize">{value}</span>
    </div>
  );
}
