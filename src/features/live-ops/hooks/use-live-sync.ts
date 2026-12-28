'use client';

import * as React from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import type {
  ConnectionStatus,
  PaginatedRequestsResponse,
  ProviderLocationEvent,
  ProvidersResponse,
  RequestStatus,
  RequestStatusEvent,
  RequestSummaryCounts,
  ServiceRequest,
} from '@/types';
import { ApiError, notifySessionExpired } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';
import { liveEventSchema } from '@/lib/validation';
import {
  fetchProviders,
  fetchRequestDetailSnapshot,
  fetchRequestsSnapshot,
} from '../api';
import {
  createReconcilerState,
  reconcileLiveEvent,
  syncWatermarksFromSnapshot,
  type ReconcilerState,
} from '../utils/event-reconciler';

export interface UseLiveSyncOptions {
  activeRequestId?: string | null;
  enabled?: boolean;
}

export interface LiveSyncTelemetry {
  status: ConnectionStatus;
  lastSyncedAt: string | null;
  appliedCount: number;
  droppedDuplicateCount: number;
  droppedOutdatedCount: number;
  disconnect: () => void;
  reconnect: () => Promise<void>;
}

const MAX_RECONNECT_DELAY_MS = 8_000;
const BASE_RECONNECT_DELAY_MS = 1_000;
const REQUEST_INVALIDATE_DEBOUNCE_MS = 250;

type SummaryBucket = keyof Omit<RequestSummaryCounts, 'total'>;

function statusToSummaryBucket(status: RequestStatus): SummaryBucket {
  if (status === 'PENDING') return 'pending';
  if (status === 'ACCEPTED') return 'accepted';
  if (status === 'COMPLETED') return 'completed';
  return 'cancelled';
}

function adjustSummary(
  summary: RequestSummaryCounts,
  previousStatus: RequestStatus,
  nextStatus: RequestStatus,
): RequestSummaryCounts {
  if (previousStatus === nextStatus) return summary;
  const prevBucket = statusToSummaryBucket(previousStatus);
  const nextBucket = statusToSummaryBucket(nextStatus);
  const next: RequestSummaryCounts = {
    ...summary,
    [prevBucket]: Math.max(0, summary[prevBucket] - 1),
    [nextBucket]: summary[nextBucket] + 1,
  };
  return {
    ...next,
    total: next.pending + next.accepted + next.completed + next.cancelled,
  };
}

function patchRequestItem(item: ServiceRequest, event: RequestStatusEvent): ServiceRequest {
  return {
    ...item,
    status: event.payload.status,
    assignedProviderId: event.payload.assignedProviderId,
    assignedProviderName: event.payload.assignedProviderName,
    ...(event.payload.cancellationReason !== undefined
      ? { cancellationReason: event.payload.cancellationReason }
      : {}),
    ...(event.payload.cancelledBy !== undefined
      ? { cancelledBy: event.payload.cancelledBy }
      : {}),
    updatedAt: event.timestamp,
    sequence: event.sequence,
  };
}

function applyProviderEvent(queryClient: QueryClient, event: ProviderLocationEvent): void {
  queryClient.setQueryData<ProvidersResponse>(queryKeys.providers, (current) => {
    if (!current) return current;
    let found = false;
    const items = current.items.map((provider) => {
      if (provider.id !== event.entityId) return provider;
      found = true;
      const coordsChanged =
        provider.location.lat !== event.payload.location.lat ||
        provider.location.lng !== event.payload.location.lng;
      const nextLastLocationAt =
        event.payload.lastLocationAt !== undefined
          ? event.payload.lastLocationAt
          : coordsChanged
            ? event.timestamp
            : provider.lastLocationAt;
      return {
        ...provider,
        status: event.payload.status,
        location: event.payload.location,
        activeRequestId: event.payload.activeRequestId,
        lastLocationAt: nextLastLocationAt,
        sequence: event.sequence,
      };
    });
    if (!found) return current;
    return {
      ...current,
      items,
      serverTime: event.timestamp,
    };
  });
}

function applyRequestEvent(queryClient: QueryClient, event: RequestStatusEvent): void {
  const detailKey = queryKeys.requestDetail(event.entityId);
  const cachedDetail = queryClient.getQueryData<{ item: ServiceRequest; serverTime: string }>(
    detailKey,
  );
  const listEntries = queryClient.getQueriesData<PaginatedRequestsResponse>({
    queryKey: queryKeys.requests(),
  });

  let previousStatus: RequestStatus | null = cachedDetail?.item.status ?? null;
  if (!previousStatus) {
    for (const [, data] of listEntries) {
      const matched = data?.items.find((row) => row.id === event.entityId);
      if (matched) {
        previousStatus = matched.status;
        break;
      }
    }
  }

  for (const [key, data] of listEntries) {
    if (!data) continue;
    let touched = false;
    const items = data.items.map((row) => {
      if (row.id !== event.entityId) return row;
      touched = true;
      return patchRequestItem(row, event);
    });
    const summary =
      previousStatus && previousStatus !== event.payload.status
        ? adjustSummary(data.summary, previousStatus, event.payload.status)
        : data.summary;
    if (touched || summary !== data.summary) {
      queryClient.setQueryData<PaginatedRequestsResponse>(key, {
        ...data,
        items,
        summary,
        serverTime: event.timestamp,
      });
    }
  }

  if (cachedDetail) {
    queryClient.setQueryData<{ item: ServiceRequest; serverTime: string }>(detailKey, {
      item: patchRequestItem(cachedDetail.item, event),
      serverTime: event.timestamp,
    });
  }
}

export function useLiveSync({
  activeRequestId = null,
  enabled = true,
}: UseLiveSyncOptions = {}): LiveSyncTelemetry {
  const queryClient = useQueryClient();
  const [status, setStatus] = React.useState<ConnectionStatus>(
    enabled ? 'reconnecting' : 'disconnected',
  );
  const [lastSyncedAt, setLastSyncedAt] = React.useState<string | null>(null);
  const [appliedCount, setAppliedCount] = React.useState(0);
  const [droppedDuplicateCount, setDroppedDuplicateCount] = React.useState(0);
  const [droppedOutdatedCount, setDroppedOutdatedCount] = React.useState(0);

  const reconcilerRef = React.useRef<ReconcilerState>(createReconcilerState());
  const eventSourceRef = React.useRef<EventSource | null>(null);
  const retryTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const invalidateRequestsTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryAttemptRef = React.useRef(0);
  const manualDisconnectRef = React.useRef(false);
  const mountedRef = React.useRef(true);
  const activeRequestIdRef = React.useRef<string | null>(activeRequestId);

  React.useEffect(() => {
    activeRequestIdRef.current = activeRequestId;
  }, [activeRequestId]);

  const clearInvalidateRequestsTimer = React.useCallback(() => {
    if (invalidateRequestsTimerRef.current !== null) {
      clearTimeout(invalidateRequestsTimerRef.current);
      invalidateRequestsTimerRef.current = null;
    }
  }, []);

  const scheduleRequestsInvalidation = React.useCallback(() => {
    clearInvalidateRequestsTimer();
    invalidateRequestsTimerRef.current = setTimeout(() => {
      invalidateRequestsTimerRef.current = null;
      if (!mountedRef.current) return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.requests() });
    }, REQUEST_INVALIDATE_DEBOUNCE_MS);
  }, [clearInvalidateRequestsTimer, queryClient]);

  const clearRetryTimer = React.useCallback(() => {
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const closeEventSource = React.useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  }, []);

  const handleUpdateEvent = React.useCallback(
    (messageEvent: MessageEvent<string>) => {
      let raw: unknown;
      try {
        raw = JSON.parse(messageEvent.data);
      } catch {
        return;
      }

      const parsed = liveEventSchema.safeParse(raw);
      if (!parsed.success) {
        return;
      }

      const result = reconcileLiveEvent(reconcilerRef.current, parsed.data);
      reconcilerRef.current = result.state;

      if (!result.accepted) {
        if (result.reason === 'duplicate') {
          setDroppedDuplicateCount((count) => count + 1);
        } else {
          setDroppedOutdatedCount((count) => count + 1);
        }
        return;
      }

      if (result.event.entityType === 'provider') {
        applyProviderEvent(queryClient, result.event);
      } else {
        applyRequestEvent(queryClient, result.event);
        scheduleRequestsInvalidation();
      }

      setAppliedCount((count) => count + 1);
      setLastSyncedAt(result.event.timestamp);
    },
    [queryClient, scheduleRequestsInvalidation],
  );

  const openStreamRef = React.useRef<() => void>(() => {});
  const resyncRef = React.useRef<() => Promise<void>>(async () => {});

  const scheduleReconnect = React.useCallback(() => {
    clearRetryTimer();
    const delay = Math.min(
      BASE_RECONNECT_DELAY_MS * 2 ** retryAttemptRef.current,
      MAX_RECONNECT_DELAY_MS,
    );
    retryAttemptRef.current += 1;
    retryTimerRef.current = setTimeout(() => {
      if (!mountedRef.current || manualDisconnectRef.current) return;
      void resyncRef.current();
    }, delay);
  }, [clearRetryTimer]);

  const openStream = React.useCallback(() => {
    if (typeof EventSource === 'undefined' || !mountedRef.current) {
      return;
    }
    closeEventSource();
    clearRetryTimer();

    const source = new EventSource('/api/events');
    eventSourceRef.current = source;

    source.onopen = () => {
      if (!mountedRef.current || manualDisconnectRef.current) {
        source.close();
        return;
      }
      retryAttemptRef.current = 0;
      setStatus('connected');
      setLastSyncedAt((prev) => prev ?? new Date().toISOString());
    };

    source.addEventListener('update', handleUpdateEvent as EventListener);

    source.onerror = () => {
      if (!mountedRef.current || manualDisconnectRef.current) {
        source.close();
        return;
      }
      source.close();
      if (eventSourceRef.current === source) {
        eventSourceRef.current = null;
      }
      setStatus('reconnecting');
      scheduleReconnect();
    };
  }, [clearRetryTimer, closeEventSource, handleUpdateEvent, scheduleReconnect]);

  const resyncAndReconnect = React.useCallback(async () => {
    if (!mountedRef.current || manualDisconnectRef.current) return;
    setStatus('reconnecting');
    closeEventSource();
    clearRetryTimer();
    clearInvalidateRequestsTimer();

    const requestId = activeRequestIdRef.current;

    try {
      const detailPromise = requestId
        ? fetchRequestDetailSnapshot(requestId).catch((error: unknown) => {
            if (error instanceof ApiError && error.status === 401) {
              throw error;
            }
            return null;
          })
        : Promise.resolve(null);

      const [providersRes, requestsRes, detailRes] = await Promise.all([
        fetchProviders(),
        fetchRequestsSnapshot(),
        detailPromise,
      ]);

      if (!mountedRef.current || manualDisconnectRef.current) return;

      queryClient.setQueryData<ProvidersResponse>(queryKeys.providers, providersRes);
      if (detailRes && requestId) {
        queryClient.setQueryData(queryKeys.requestDetail(requestId), detailRes);
      }

      const snapshotRequests = detailRes
        ? [...requestsRes.items, detailRes.item]
        : requestsRes.items;
      reconcilerRef.current = syncWatermarksFromSnapshot(
        reconcilerRef.current,
        providersRes.items,
        snapshotRequests,
      );

      await queryClient.invalidateQueries({ queryKey: queryKeys.requests() });

      setLastSyncedAt(providersRes.serverTime);
      openStreamRef.current();
    } catch (error) {
      if (!mountedRef.current || manualDisconnectRef.current) return;
      if (error instanceof ApiError && error.status === 401) {
        manualDisconnectRef.current = true;
        clearRetryTimer();
        clearInvalidateRequestsTimer();
        closeEventSource();
        setStatus('disconnected');
        if (error.code === 'UNAUTHORIZED') {
          notifySessionExpired();
        }
        return;
      }
      setStatus('reconnecting');
      scheduleReconnect();
    }
  }, [clearInvalidateRequestsTimer, clearRetryTimer, closeEventSource, queryClient, scheduleReconnect]);

  openStreamRef.current = openStream;
  resyncRef.current = resyncAndReconnect;

  const disconnect = React.useCallback(() => {
    manualDisconnectRef.current = true;
    clearRetryTimer();
    clearInvalidateRequestsTimer();
    closeEventSource();
    setStatus('disconnected');
  }, [clearInvalidateRequestsTimer, clearRetryTimer, closeEventSource]);

  const reconnect = React.useCallback(async () => {
    manualDisconnectRef.current = false;
    retryAttemptRef.current = 0;
    await resyncAndReconnect();
  }, [resyncAndReconnect]);

  React.useEffect(() => {
    mountedRef.current = true;
    if (!enabled) {
      manualDisconnectRef.current = true;
      closeEventSource();
      clearRetryTimer();
      clearInvalidateRequestsTimer();
      setStatus('disconnected');
      return () => {
        mountedRef.current = false;
      };
    }

    manualDisconnectRef.current = false;
    retryAttemptRef.current = 0;
    openStream();

    return () => {
      mountedRef.current = false;
      clearRetryTimer();
      clearInvalidateRequestsTimer();
      closeEventSource();
    };
  }, [clearInvalidateRequestsTimer, clearRetryTimer, closeEventSource, enabled, openStream]);

  return {
    status,
    lastSyncedAt,
    appliedCount,
    droppedDuplicateCount,
    droppedOutdatedCount,
    disconnect,
    reconnect,
  };
}
