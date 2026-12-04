/**
 * AccreditIQ — Canonical API Client & Auth Token Resolver
 *
 * Unifies Bearer token retrieval (`accreditiq_token` primary, legacy `token`/`accessToken` fallback)
 * and structured error/JSON handling across all frontend modules.
 */

import { API_BASE } from '@/config/api';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  [key: string]: any;
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    localStorage.getItem('accreditiq_token') ||
    localStorage.getItem('token') ||
    localStorage.getItem('accessToken') ||
    null
  );
}

export function getAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getAuthToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T & ApiResponse<T>> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...getAuthHeaders(),
    ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${API_BASE}${normalizedPath}`, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({
    success: false,
    error: `HTTP ${res.status} ${res.statusText}`,
  }));

  if (!res.ok) {
    throw new Error(payload?.error || `Request failed with status ${res.status}`);
  }

  return payload;
}
