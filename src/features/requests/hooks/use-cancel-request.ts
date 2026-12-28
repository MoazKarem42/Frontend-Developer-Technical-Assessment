'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';
import { toast } from '@/components/ui';
import { cancelRequest, type CancelRequestResponse } from '../api';

export interface CancelRequestVariables {
  id: string;
  reason?: string;
}

export function useCancelRequest() {
  const queryClient = useQueryClient();
  // Synchronous guard blocks double-clicks within the same React commit frame before isPending flips.
  const inFlightRef = React.useRef(false);

  const mutation = useMutation<CancelRequestResponse, Error, CancelRequestVariables>({
    mutationFn: ({ id, reason }) => cancelRequest(id, reason),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.requestDetail(data.item.id), {
        item: data.item,
        serverTime: data.item.updatedAt,
      });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.requests() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.requestDetail(data.item.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.providers }),
      ]);
      toast({
        variant: 'success',
        title: `Request ${data.item.id} cancelled`,
        description: `${data.item.customerName} has been moved to Cancelled.`,
      });
    },
    onError: (error) => {
      const message =
        error instanceof ApiError
          ? error.message
          : error.message || 'Could not cancel the service request. Please try again.';
      toast({
        variant: 'error',
        title: 'Cancellation failed',
        description: message,
      });
    },
  });

  const mutateWithLock = React.useCallback(
    (variables: CancelRequestVariables, options?: Parameters<typeof mutation.mutate>[1]) => {
      if (inFlightRef.current || mutation.isPending) return;
      inFlightRef.current = true;
      mutation.mutate(variables, {
        ...options,
        onSettled: (...args) => {
          inFlightRef.current = false;
          options?.onSettled?.(...args);
        },
      });
    },
    [mutation],
  );

  const mutateAsyncWithLock = React.useCallback(
    (variables: CancelRequestVariables) => {
      if (inFlightRef.current || mutation.isPending) {
        return Promise.reject(new ApiError(409, 'CONFLICT', 'Cancellation is already in progress.'));
      }
      inFlightRef.current = true;
      return mutation.mutateAsync(variables).finally(() => {
        inFlightRef.current = false;
      });
    },
    [mutation],
  );

  return {
    ...mutation,
    mutate: mutateWithLock,
    mutateAsync: mutateAsyncWithLock,
    isLocked: mutation.isPending,
  };
}
