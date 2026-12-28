import type { PaginatedRequestsResponse, ProvidersResponse, ServiceRequest } from '@/types';
import { apiFetch } from '@/lib/api-client';

export function fetchProviders(): Promise<ProvidersResponse> {
  return apiFetch<ProvidersResponse>('/api/providers');
}

export function fetchRequestsSnapshot(): Promise<PaginatedRequestsResponse> {
  return apiFetch<PaginatedRequestsResponse>('/api/requests?page=1&pageSize=50');
}

export function fetchRequestDetailSnapshot(
  id: string,
): Promise<{ item: ServiceRequest; serverTime: string }> {
  return apiFetch<{ item: ServiceRequest; serverTime: string }>(
    `/api/requests/${encodeURIComponent(id)}`,
  );
}
