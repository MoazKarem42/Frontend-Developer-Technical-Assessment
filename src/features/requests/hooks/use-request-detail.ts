'use client';

import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-client';
import { fetchRequestDetail } from '../api';

export function useRequestDetail(id: string | null) {
  return useQuery({
    queryKey: queryKeys.requestDetail(id ?? ''),
    queryFn: () => fetchRequestDetail(id!),
    enabled: Boolean(id),
  });
}
