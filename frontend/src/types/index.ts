export type SubscriptionTier = 'free' | 'starter' | 'pro' | 'enterprise';
export type JobStatus = 'pending' | 'queued' | 'processing' | 'complete' | 'failed' | 'deleted';

export interface User {
  id: string;
  email: string;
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

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string } | null;
}

export interface PaginatedJobs {
  jobs: Job[];
  nextCursor: string | null;
}

export interface PlanDefinition {
  name: string;
  tier: SubscriptionTier;
  monthlyPrice: number;
  yearlyPrice: number;
  jobLimit: number | 'Unlimited';
  features: string[];
  hasStripeIntegration: boolean;
}
