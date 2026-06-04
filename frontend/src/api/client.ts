import axios from 'axios';
import type { ApiResponse } from '@/types';

const client = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = [];

function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token!);
    }
  });
  failedQueue = [];
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return client(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await client.post('/auth/refresh');
        isRefreshing = false;
        processQueue(null);
        return client(originalRequest);
      } catch (refreshError) {
        isRefreshing = false;
        processQueue(refreshError, null);
        // Clear auth state - will be handled by the component
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export async function apiGet<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const response = await client.get<ApiResponse<T>>(url, { params });
  return response.data.data as T;
}

export async function apiPost<T>(url: string, body?: unknown, config?: import('axios').AxiosRequestConfig): Promise<T> {
  let finalConfig = config;
  if (body instanceof FormData) {
    finalConfig = { ...config, headers: { ...config?.headers, 'Content-Type': 'multipart/form-data' } };
  }
  const response = await client.post<ApiResponse<T>>(url, body, finalConfig);
  return response.data.data as T;
}

export async function apiPatch<T>(url: string, body?: unknown): Promise<T> {
  const response = await client.patch<ApiResponse<T>>(url, body);
  return response.data.data as T;
}

export async function apiDelete<T>(url: string): Promise<T> {
  const response = await client.delete<ApiResponse<T>>(url);
  return response.data.data as T;
}

export default client;
