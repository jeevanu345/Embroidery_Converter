import React, { memo } from 'react';
import Badge from '@/components/ui/Badge';
import { formatRelativeTime, formatNumber } from '@/utils/format';
import type { Job, JobStatus } from '@/types';

interface JobCardProps {
  job: Job;
  onDownload?: (job: Job) => void;
  onDelete?: (job: Job) => void;
  onClick?: (job: Job) => void;
}

const JobCard = memo(function JobCard({ job, onDownload, onDelete, onClick }: JobCardProps) {
  const statusLabel = job.status.charAt(0).toUpperCase() + job.status.slice(1);

  return (
    <div
      onClick={() => onClick?.(job)}
      className="bg-surface border border-border-subtle rounded-xl overflow-hidden hover:border-accent/30 transition-colors cursor-pointer group"
    >
      {/* Preview thumbnail */}
      <div className="aspect-[4/3] bg-elevated flex items-center justify-center overflow-hidden">
        {job.output_preview_url ? (
          <img
            src={job.output_preview_url}
            alt={job.input_filename || 'Design'}
            className="w-full h-full object-contain p-4"
            loading="lazy"
          />
        ) : job.status === 'processing' ? (
          <div className="text-center">
            <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full mx-auto mb-2" />
            <p className="text-xs text-muted">Processing...</p>
          </div>
        ) : job.status === 'failed' ? (
          <div className="text-center text-muted">
            <div className="text-3xl mb-2">⚠</div>
            <p className="text-xs">Failed</p>
          </div>
        ) : (
          <div className="text-center text-muted">
            <div className="text-3xl mb-2">🖼️</div>
            <p className="text-xs">{statusLabel}</p>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm truncate font-medium" title={job.input_filename || 'Untitled'}>
            {job.input_filename || 'Untitled Design'}
          </p>
          <Badge variant={job.status as JobStatus}>{statusLabel}</Badge>
        </div>

        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            {job.stitch_count != null ? `${formatNumber(job.stitch_count)} stitches` : '—'}
          </span>
          <span>{formatRelativeTime(job.created_at)}</span>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {job.status === 'complete' && onDownload && (
            <button
              onClick={(e) => { e.stopPropagation(); onDownload(job); }}
              className="flex-1 bg-accent/10 hover:bg-accent/20 text-accent text-xs font-medium rounded-lg py-1.5 transition-colors"
            >
              Download
            </button>
          )}
          {onDelete && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(job); }}
              className="px-3 border border-border-subtle hover:border-danger/30 text-muted hover:text-danger text-xs rounded-lg py-1.5 transition-colors"
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

export default JobCard;
