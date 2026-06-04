export type SubscriptionTier = 'free' | 'starter' | 'pro' | 'enterprise';

export type JobStatus = 'pending' | 'queued' | 'processing' | 'complete' | 'failed' | 'deleted';

export interface User {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  subscription_tier: SubscriptionTier;
  stripe_customer_id: string | null;
  monthly_job_count: number;
  monthly_job_reset_date: string;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface Job {
  id: string;
  user_id: string;
  status: JobStatus;
  input_filename: string | null;
  input_image_url: string | null;
  output_dst_url: string | null;
  output_preview_url: string | null;
  settings: JobSettings;
  stitch_count: number | null;
  thread_colors: ThreadColor[] | null;
  estimated_sew_time_minutes: number | null;
  processing_time_ms: number | null;
  error_message: string | null;
  bullmq_job_id: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface ThreadColor {
  hex: string;
  name: string;
  pixel_percentage: number;
}

export interface JobSettings {
  fabric_type: string;
  stitch_density: number;
  max_colors: number;
  pull_compensation_mm: number;
  underlay_enabled: boolean;
}

export interface Feedback {
  id: string;
  job_id: string;
  user_id: string;
  rating: number;
  notes: string | null;
  created_at: string;
}

export interface CreateUserInput {
  email: string;
  password_hash: string;
  full_name: string;
}

export interface UpdateUserInput {
  full_name?: string;
  password_hash?: string;
  subscription_tier?: SubscriptionTier;
  stripe_customer_id?: string | null;
  monthly_job_count?: number;
  monthly_job_reset_date?: string;
  is_verified?: boolean;
}

export interface CreateJobInput {
  user_id: string;
  input_filename: string;
  input_image_url: string;
  settings: JobSettings;
  bullmq_job_id?: string;
}

export interface CreateFeedbackInput {
  job_id: string;
  user_id: string;
  rating: number;
  notes?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string } | null;
}

export interface ProgressEvent {
  stage: string;
  progress: number;
  message: string;
}

export interface PaginatedResponse<T> {
  jobs: T[];
  nextCursor: string | null;
}

export interface PlanDefinition {
  name: string;
  tier: SubscriptionTier;
  monthlyPrice: number;
  yearlyPrice: number;
  jobLimit: number;
  features: string[];
  stripePriceId: string;
}

export const PLAN_LIMITS: Record<SubscriptionTier, number> = {
  free: 3,
  starter: 50,
  pro: 200,
  enterprise: -1,
};
