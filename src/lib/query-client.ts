import { QueryClient } from '@tanstack/react-query';
import type { RequestsQueryParams } from '@/types';
import { ApiError } from './api-client';

export const queryKeys = {
  authMe: ['auth', 'me'] as const,
  requests: (params?: RequestsQueryParams) =>
    params ? (['requests', params] as const) : (['requests'] as const),
  requestDetail: (id: string) => ['request', id] as const,
  providers: ['providers'] as const,
};

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        retry: (count, err) => {
          if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
            return false;
          }
          return count < 1;
        },
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
