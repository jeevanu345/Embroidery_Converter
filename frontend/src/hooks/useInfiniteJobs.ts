import { useRef, useCallback, useEffect } from 'react';
import type { Job } from '@/types';

export interface UseInfiniteJobsOptions {
  fetchPage: (cursor: string | null) => Promise<{ jobs: Job[]; nextCursor: string | null }>;
  enabled?: boolean;
}

export function useInfiniteJobs({ fetchPage, enabled = true }: UseInfiniteJobsOptions) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<string | null>(null);
  const loadingRef = useRef(false);
  const hasMoreRef = useRef(true);

  const loadMore = useCallback(async () => {
    if (loadingRef.current || !hasMoreRef.current || !enabled) return;
    loadingRef.current = true;

    try {
      const result = await fetchPage(cursorRef.current);
      cursorRef.current = result.nextCursor;
      hasMoreRef.current = result.nextCursor !== null;
    } finally {
      loadingRef.current = false;
    }
  }, [fetchPage, enabled]);

  useEffect(() => {
    if (!enabled) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMoreRef.current) {
          loadMore();
        }
      },
      { threshold: 0.1 }
    );

    const sentinel = sentinelRef.current;
    if (sentinel) {
      observer.observe(sentinel);
    }

    return () => {
      if (sentinel) {
        observer.unobserve(sentinel);
      }
      observer.disconnect();
    };
  }, [loadMore, enabled]);

  return { sentinelRef, isLoading: loadingRef, hasMore: hasMoreRef, loadMore };
}
