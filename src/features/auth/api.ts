import type { SessionInfo } from '@/types';
import { apiFetch } from '@/lib/api-client';
import type { LoginInput } from '@/lib/validation';

export function fetchMe(): Promise<SessionInfo> {
  return apiFetch<SessionInfo>('/api/auth/me');
}

export function loginRequest(input: LoginInput): Promise<SessionInfo> {
  return apiFetch<SessionInfo>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function logoutRequest(): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>('/api/auth/logout', {
    method: 'POST',
  });
}
