import { apiGet, apiPost, apiDelete } from '@/api/client';
import type { Job, PaginatedJobs } from '@/types';

export interface JobSettings {
  fabric_type?: string;
  stitch_density?: number;
  max_colors?: number;
  pull_compensation_mm?: number;
  underlay_enabled?: boolean;
}

export function createJob(formData: FormData): Promise<{ jobId: string; status: string }> {
  return apiPost<{ jobId: string; status: string }>('/jobs/', formData);
}

export function getJobs(cursor?: string | null, limit?: number, status?: string): Promise<PaginatedJobs> {
  const params: Record<string, unknown> = {};
  if (cursor) params.cursor = cursor;
  if (limit) params.limit = limit;
  if (status && status !== 'all') params.status = status;
  return apiGet<PaginatedJobs>('/jobs/', params);
}

export async function getJob(jobId: string): Promise<Job> {
  const data = await apiGet<{ job: Job }>(`/jobs/${jobId}`);
  return data.job;
}

export function getJobDownloadUrl(jobId: string): Promise<{ url: string; filename: string; expiresAt: string }> {
  return apiGet<{ url: string; filename: string; expiresAt: string }>(`/jobs/${jobId}/download`);
}

export function deleteJob(jobId: string): Promise<void> {
  return apiDelete<void>(`/jobs/${jobId}`);
}

export function submitFeedback(jobId: string, rating: number, notes?: string): Promise<void> {
  return apiPost<void>(`/jobs/${jobId}/feedback`, { rating, notes });
}
