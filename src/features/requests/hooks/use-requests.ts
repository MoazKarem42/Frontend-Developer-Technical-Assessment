'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { RequestsQueryParams } from '@/types';
import { queryKeys } from '@/lib/query-client';
import { fetchRequests } from '../api';

export function useRequests(params: RequestsQueryParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.requests(params),
    queryFn: () => fetchRequests(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}
