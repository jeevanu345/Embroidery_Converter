import { apiGet, apiPost, apiPatch } from '@/api/client';
import type { User } from '@/types';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
}

export interface UpdateProfileInput {
  fullName?: string;
  currentPassword?: string;
  newPassword?: string;
}

export function loginUser(input: LoginInput): Promise<{ user: User }> {
  return apiPost<{ user: User }>('/auth/login', input);
}

export function registerUser(input: RegisterInput): Promise<{ user: User }> {
  return apiPost<{ user: User }>('/auth/register', input);
}

export function refreshToken(): Promise<void> {
  return apiPost<void>('/auth/refresh');
}

export function logoutUser(): Promise<void> {
  return apiPost<void>('/auth/logout');
}

export function getMe(): Promise<{ user: User }> {
  return apiGet<{ user: User }>('/auth/me');
}

export function updateMe(input: UpdateProfileInput): Promise<{ user: User }> {
  return apiPatch<{ user: User }>('/auth/me', input);
}
