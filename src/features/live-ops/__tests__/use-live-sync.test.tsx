import * as React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type {
  LiveEvent,
  PaginatedRequestsResponse,
  ProvidersResponse,
  ServiceRequest,
} from '@/types';
import { queryKeys } from '@/lib/query-client';
import { useLiveSync } from '../hooks/use-live-sync';

class MockEventSource {
  static instances: MockEventSource[] = [];

  readonly url: string;
  onopen: ((ev: Event) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  closed = false;
  private listeners = new Map<string, Set<EventListener>>();

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: EventListener): void {
    const set = this.listeners.get(type) ?? new Set<EventListener>();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: EventListener): void {
    this.listeners.get(type)?.delete(listener);
  }

  close(): void {
    this.closed = true;
  }

  triggerOpen(): void {
    this.onopen?.(new Event('open'));
  }

  emitUpdate(event: LiveEvent): void {
    const msg = new MessageEvent('update', { data: JSON.stringify(event) });
    for (const listener of this.listeners.get('update') ?? []) {
      listener(msg);
    }
  }
}

const sampleRequest: ServiceRequest = {
  id: 'REQ-1001',
  customerName: 'Apex Medical Labs',
  assignedProviderId: null,
  assignedProviderName: null,
  status: 'PENDING',
  pickup: { lat: 37.7892, lng: -122.4014 },
  destination: { lat: 37.7568, lng: -122.4312 },
  createdAt: '2026-12-28T09:40:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
  sequence: 1,
};

const initialProvidersResponse: ProvidersResponse = {
  items: [
    {
      id: 'PRV-01',
      name: 'Marcus Vance',
      status: 'AVAILABLE',
      location: { lat: 37.7845, lng: -122.4088 },
      activeRequestId: null,
      lastLocationAt: '2026-12-28T10:00:00.000Z',
      sequence: 1,
    },
  ],
  staleThresholdMs: 20_000,
  serverTime: '2026-12-28T10:00:00.000Z',
};

const initialRequestsResponse: PaginatedRequestsResponse = {
  items: [sampleRequest],
  pagination: {
    page: 1,
    pageSize: 10,
    total: 1,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  },
  summary: {
    pending: 10,
    accepted: 9,
    completed: 10,
    cancelled: 7,
    total: 36,
  },
  serverTime: '2026-12-28T10:00:00.000Z',
};

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useLiveSync', () => {
  const originalEventSource = globalThis.EventSource;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    MockEventSource.instances = [];
    globalThis.EventSource = MockEventSource as unknown as typeof EventSource;
  });

  afterEach(() => {
    globalThis.EventSource = originalEventSource;
    globalThis.fetch = originalFetch;
  });

  it('patches providers, requests list, summary counts, and detail cache while ignoring duplicates and outdated events', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const listKey = queryKeys.requests({ status: 'ALL', page: 1, pageSize: 10 });
    queryClient.setQueryData(queryKeys.providers, initialProvidersResponse);
    queryClient.setQueryData(listKey, initialRequestsResponse);
    queryClient.setQueryData(queryKeys.requestDetail('REQ-1001'), {
      item: sampleRequest,
      serverTime: '2026-12-28T10:00:00.000Z',
    });

    const { result } = renderHook(() => useLiveSync({ activeRequestId: 'REQ-1001' }), {
      wrapper: createWrapper(queryClient),
    });

    expect(MockEventSource.instances).toHaveLength(1);
    const source = MockEventSource.instances[0]!;
    expect(source.url).toBe('/api/events');

    act(() => {
      source.triggerOpen();
    });
    expect(result.current.status).toBe('connected');

    // Apply ProviderLocationEvent
    act(() => {
      source.emitUpdate({
        eventId: 'evt-p-1',
        entityType: 'provider',
        entityId: 'PRV-01',
        sequence: 3,
        timestamp: '2026-12-28T10:00:10.000Z',
        payload: {
          status: 'EN_ROUTE',
          location: { lat: 37.7901, lng: -122.4152 },
          activeRequestId: 'REQ-1001',
        },
      });
    });

    const patchedProviders = queryClient.getQueryData<ProvidersResponse>(queryKeys.providers);
    expect(patchedProviders?.items[0]?.status).toBe('EN_ROUTE');
    expect(patchedProviders?.items[0]?.location).toEqual({ lat: 37.7901, lng: -122.4152 });
    expect(patchedProviders?.items[0]?.sequence).toBe(3);

    // Apply RequestStatusEvent (PENDING -> ACCEPTED)
    act(() => {
      source.emitUpdate({
        eventId: 'evt-r-1',
        entityType: 'request',
        entityId: 'REQ-1001',
        sequence: 2,
        timestamp: '2026-12-28T10:00:12.000Z',
        payload: {
          status: 'ACCEPTED',
          assignedProviderId: 'PRV-01',
          assignedProviderName: 'Marcus Vance',
        },
      });
    });

    const patchedList = queryClient.getQueryData<PaginatedRequestsResponse>(listKey);
    expect(patchedList?.items[0]?.status).toBe('ACCEPTED');
    expect(patchedList?.items[0]?.assignedProviderName).toBe('Marcus Vance');
    expect(patchedList?.summary).toEqual({
      pending: 9,
      accepted: 10,
      completed: 10,
      cancelled: 7,
      total: 36,
    });

    const patchedDetail = queryClient.getQueryData<{ item: ServiceRequest; serverTime: string }>(
      queryKeys.requestDetail('REQ-1001'),
    );
    expect(patchedDetail?.item.status).toBe('ACCEPTED');
    expect(result.current.appliedCount).toBe(2);

    // Duplicate eventId ignored and does NOT overwrite newer state
    act(() => {
      source.emitUpdate({
        eventId: 'evt-p-1',
        entityType: 'provider',
        entityId: 'PRV-01',
        sequence: 4,
        timestamp: '2026-12-28T10:00:15.000Z',
        payload: {
          status: 'OFFLINE',
          location: { lat: 37.72, lng: -122.49 },
          activeRequestId: null,
        },
      });
    });

    expect(result.current.droppedDuplicateCount).toBe(1);
    expect(queryClient.getQueryData<ProvidersResponse>(queryKeys.providers)?.items[0]?.status).toBe(
      'EN_ROUTE',
    );

    // Outdated sequence ignored and does NOT overwrite newer state
    act(() => {
      source.emitUpdate({
        eventId: 'evt-p-old',
        entityType: 'provider',
        entityId: 'PRV-01',
        sequence: 2,
        timestamp: '2026-12-28T10:00:16.000Z',
        payload: {
          status: 'AVAILABLE',
          location: { lat: 37.73, lng: -122.48 },
          activeRequestId: null,
        },
      });
    });

    expect(result.current.droppedOutdatedCount).toBe(1);
    expect(queryClient.getQueryData<ProvidersResponse>(queryKeys.providers)?.items[0]?.sequence).toBe(
      3,
    );
  });

  it('disconnects cleanly and resynchronizes from authoritative APIs on reconnect', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const resyncProviders: ProvidersResponse = {
      items: [
        {
          id: 'PRV-01',
          name: 'Marcus Vance',
          status: 'BUSY',
          location: { lat: 37.7999, lng: -122.4011 },
          activeRequestId: 'REQ-1001',
          lastLocationAt: '2026-12-28T10:02:00.000Z',
          sequence: 9,
        },
      ],
      staleThresholdMs: 20_000,
      serverTime: '2026-12-28T10:02:00.000Z',
    };

    const resyncRequest: ServiceRequest = {
      ...sampleRequest,
      status: 'COMPLETED',
      assignedProviderId: 'PRV-01',
      assignedProviderName: 'Marcus Vance',
      updatedAt: '2026-12-28T10:02:00.000Z',
      sequence: 7,
    };

    const resyncRequests: PaginatedRequestsResponse = {
      ...initialRequestsResponse,
      items: [resyncRequest],
      serverTime: '2026-12-28T10:02:00.000Z',
    };

    const jsonResponse = (payload: unknown) =>
      ({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => payload,
      }) as Response;

    const fetchMock = jest.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/providers') {
        return jsonResponse(resyncProviders);
      }
      if (url.startsWith('/api/requests/REQ-1001')) {
        return jsonResponse({ item: resyncRequest, serverTime: '2026-12-28T10:02:00.000Z' });
      }
      if (url.startsWith('/api/requests')) {
        return jsonResponse(resyncRequests);
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });
    globalThis.fetch = fetchMock as typeof fetch;

    const { result } = renderHook(() => useLiveSync({ activeRequestId: 'REQ-1001' }), {
      wrapper: createWrapper(queryClient),
    });

    const firstSource = MockEventSource.instances[0]!;
    act(() => {
      firstSource.triggerOpen();
    });
    expect(result.current.status).toBe('connected');

    act(() => {
      result.current.disconnect();
    });
    expect(result.current.status).toBe('disconnected');
    expect(firstSource.closed).toBe(true);

    let reconnectPromise: Promise<void>;
    act(() => {
      reconnectPromise = result.current.reconnect();
    });
    expect(result.current.status).toBe('reconnecting');

    await act(async () => {
      await reconnectPromise!;
    });

    expect(fetchMock).toHaveBeenCalledWith('/api/providers', expect.any(Object));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/requests?'),
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenCalledWith('/api/requests/REQ-1001', expect.any(Object));

    expect(MockEventSource.instances).toHaveLength(2);
    const secondSource = MockEventSource.instances[1]!;

    act(() => {
      secondSource.triggerOpen();
    });

    await waitFor(() => {
      expect(result.current.status).toBe('connected');
    });

    expect(queryClient.getQueryData<ProvidersResponse>(queryKeys.providers)?.items[0]?.sequence).toBe(
      9,
    );
    expect(
      queryClient.getQueryData<{ item: ServiceRequest }>(queryKeys.requestDetail('REQ-1001'))?.item
        .status,
    ).toBe('COMPLETED');

    // Pre-reconnect outdated event (sequence <= 9) is dropped thanks to watermark sync
    act(() => {
      secondSource.emitUpdate({
        eventId: 'evt-pre-reconnect-stale',
        entityType: 'provider',
        entityId: 'PRV-01',
        sequence: 8,
        timestamp: '2026-12-28T10:01:50.000Z',
        payload: {
          status: 'AVAILABLE',
          location: { lat: 37.74, lng: -122.44 },
          activeRequestId: null,
        },
      });
    });

    expect(result.current.droppedOutdatedCount).toBe(1);
    expect(queryClient.getQueryData<ProvidersResponse>(queryKeys.providers)?.items[0]?.status).toBe(
      'BUSY',
    );
  });

  it('invalidates requests query (debounced) for off-page request transitions and preserves lastLocationAt on status-only provider events', () => {
    jest.useFakeTimers();
    try {
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

      queryClient.setQueryData(queryKeys.providers, initialProvidersResponse);
      queryClient.setQueryData(queryKeys.requests({ status: 'ALL', page: 1, pageSize: 10 }), initialRequestsResponse);

      renderHook(() => useLiveSync({ activeRequestId: null }), {
        wrapper: createWrapper(queryClient),
      });

      const source = MockEventSource.instances[0]!;
      act(() => {
        source.triggerOpen();
      });

      // Off-page request status transition (REQ-9001 not in cached page)
      act(() => {
        source.emitUpdate({
          eventId: 'evt-offpage-1',
          entityType: 'request',
          entityId: 'REQ-9001',
          sequence: 2,
          timestamp: '2026-12-28T10:01:00.000Z',
          payload: {
            status: 'ACCEPTED',
            assignedProviderId: 'PRV-01',
            assignedProviderName: 'Marcus Vance',
          },
        });
      });

      expect(invalidateSpy).not.toHaveBeenCalled();

      act(() => {
        jest.advanceTimersByTime(260);
      });

      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.requests() });

      // Status-only provider event with same coordinates must preserve lastLocationAt
      act(() => {
        source.emitUpdate({
          eventId: 'evt-status-only',
          entityType: 'provider',
          entityId: 'PRV-01',
          sequence: 5,
          timestamp: '2026-12-28T10:05:00.000Z',
          payload: {
            status: 'BUSY',
            location: initialProvidersResponse.items[0]!.location,
            activeRequestId: 'REQ-9001',
          },
        });
      });

      const afterStatusOnly = queryClient.getQueryData<ProvidersResponse>(queryKeys.providers);
      expect(afterStatusOnly?.items[0]?.status).toBe('BUSY');
      expect(afterStatusOnly?.items[0]?.lastLocationAt).toBe(
        initialProvidersResponse.items[0]!.lastLocationAt,
      );
    } finally {
      jest.useRealTimers();
    }
  });

  it('still reconnects SSE when optional open request detail returns 404 during resync', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/providers') {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => initialProvidersResponse,
        } as Response;
      }
      if (url.startsWith('/api/requests/REQ-MISSING')) {
        return {
          ok: false,
          status: 404,
          statusText: 'Not Found',
          json: async () => ({
            error: { code: 'NOT_FOUND', message: 'Service request REQ-MISSING was not found.' },
          }),
        } as Response;
      }
      if (url.startsWith('/api/requests')) {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => initialRequestsResponse,
        } as Response;
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof fetch;

    const { result } = renderHook(() => useLiveSync({ activeRequestId: 'REQ-MISSING' }), {
      wrapper: createWrapper(queryClient),
    });

    expect(MockEventSource.instances).toHaveLength(1);

    await act(async () => {
      await result.current.reconnect();
    });

    expect(MockEventSource.instances).toHaveLength(2);
    act(() => {
      MockEventSource.instances[1]!.triggerOpen();
    });

    await waitFor(() => {
      expect(result.current.status).toBe('connected');
    });
  });
});
