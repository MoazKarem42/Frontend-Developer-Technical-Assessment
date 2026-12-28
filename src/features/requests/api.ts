import type {
  PaginatedRequestsResponse,
  RequestSummaryCounts,
  RequestsQueryParams,
  ServiceRequest,
} from '@/types';
import { apiFetch } from '@/lib/api-client';

export interface RequestDetailResponse {
  item: ServiceRequest;
  serverTime: string;
}

export interface CancelRequestResponse {
  item: ServiceRequest;
  summary: RequestSummaryCounts;
}

function buildRequestsQueryString(params: RequestsQueryParams): string {
  const searchParams = new URLSearchParams();
  if (params.search && params.search.trim().length > 0) {
    searchParams.set('search', params.search.trim());
  }
  if (params.status) {
    searchParams.set('status', params.status);
  }
  if (params.sortBy) {
    searchParams.set('sortBy', params.sortBy);
  }
  if (params.sortDir) {
    searchParams.set('sortDir', params.sortDir);
  }
  if (params.page !== undefined) {
    searchParams.set('page', String(params.page));
  }
  if (params.pageSize !== undefined) {
    searchParams.set('pageSize', String(params.pageSize));
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export function fetchRequests(params: RequestsQueryParams): Promise<PaginatedRequestsResponse> {
  return apiFetch<PaginatedRequestsResponse>(`/api/requests${buildRequestsQueryString(params)}`);
}

export function fetchRequestDetail(id: string): Promise<RequestDetailResponse> {
  return apiFetch<RequestDetailResponse>(`/api/requests/${encodeURIComponent(id)}`);
}

export function cancelRequest(id: string, reason?: string): Promise<CancelRequestResponse> {
  const trimmed = reason?.trim();
  return apiFetch<CancelRequestResponse>(`/api/requests/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: JSON.stringify(trimmed ? { reason: trimmed } : {}),
  });
}
