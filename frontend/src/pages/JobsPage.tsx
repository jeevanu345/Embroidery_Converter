import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { getJobs, getJobDownloadUrl, deleteJob } from '@/api/jobs';
import JobCard from '@/components/jobs/JobCard';
import Spinner from '@/components/ui/Spinner';
import type { Job } from '@/types';

export default function JobsPage() {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['jobs', statusFilter],
    queryFn: ({ pageParam }) => getJobs(pageParam as string | null, 20, statusFilter === 'all' ? undefined : statusFilter),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    initialPageParam: null as string | null,
  });

  const jobs = data?.pages.flatMap((p) => p.jobs) ?? [];

  // Infinite scroll observer
  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [entry] = entries;
      if (entry?.isIntersecting && hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    },
    [fetchNextPage, hasNextPage, isFetchingNextPage]
  );

  useEffect(() => {
    const observer = new IntersectionObserver(handleObserver, { threshold: 0.1 });
    const sentinel = document.getElementById('jobs-sentinel');
    if (sentinel) observer.observe(sentinel);
    return () => observer.disconnect();
  }, [handleObserver]);

  const handleDownload = useCallback(async (job: Job) => {
    try {
      const data = await getJobDownloadUrl(job.id);
      const a = document.createElement('a');
      a.href = data.url;
      a.download = data.filename;
      a.click();
    } catch {
      // silently fail
    }
  }, []);

  const handleDelete = useCallback(async (job: Job) => {
    if (!window.confirm('Delete this job?')) return;
    try {
      await deleteJob(job.id);
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    } catch {
      // silently fail
    }
  }, [queryClient]);

  const handleCardClick = useCallback((j: Job) => {
    navigate(`/jobs/${j.id}`);
  }, [navigate]);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <h1 className="font-display font-bold text-2xl">Job History</h1>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-elevated border border-border-subtle rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="queued">Queued</option>
          <option value="processing">Processing</option>
          <option value="complete">Complete</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-surface border border-border-subtle rounded-xl overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-elevated" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-elevated rounded w-3/4" />
                <div className="h-3 bg-elevated rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-5xl mb-4">📁</div>
          <h2 className="font-display font-bold text-xl mb-2">No jobs yet</h2>
          <p className="text-muted mb-6">Upload your first design to get started.</p>
          <a
            href="/digitize"
            className="inline-block bg-accent hover:bg-accent-light text-black font-semibold rounded-xl px-6 py-3 transition-colors"
          >
            Digitize a Design
          </a>
        </div>
      ) : (
        <>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {jobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onDownload={handleDownload}
                onDelete={handleDelete}
                onClick={handleCardClick}
              />
            ))}
          </div>
          <div id="jobs-sentinel" className="h-20 flex items-center justify-center">
            {isFetchingNextPage && <Spinner size="sm" />}
          </div>
        </>
      )}
    </div>
  );
}
