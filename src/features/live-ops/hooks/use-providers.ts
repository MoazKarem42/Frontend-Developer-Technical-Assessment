'use client';

import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-client';
import { fetchProviders } from '../api';

export function useProviders(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.providers,
    queryFn: fetchProviders,
    enabled: options?.enabled ?? true,
  });
}
