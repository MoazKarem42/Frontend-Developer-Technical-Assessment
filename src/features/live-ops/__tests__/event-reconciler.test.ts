import type { Provider, ProviderLocationEvent, RequestStatusEvent, ServiceRequest } from '@/types';
import {
  createReconcilerState,
  reconcileLiveEvent,
  syncWatermarksFromSnapshot,
} from '../utils/event-reconciler';
import { getStaleProviderIds, isLocationStale } from '../utils/staleness';

function makeProviderEvent(
  overrides: Partial<ProviderLocationEvent> = {},
): ProviderLocationEvent {
  return {
    eventId: 'evt-1',
    entityType: 'provider',
    entityId: 'PRV-01',
    sequence: 2,
    timestamp: '2026-12-28T10:00:10.000Z',
    payload: {
      status: 'EN_ROUTE',
      location: { lat: 37.78, lng: -122.41 },
      activeRequestId: 'REQ-1001',
    },
    ...overrides,
  };
}

function makeRequestEvent(overrides: Partial<RequestStatusEvent> = {}): RequestStatusEvent {
  return {
    eventId: 'evt-req-1',
    entityType: 'request',
    entityId: 'REQ-1001',
    sequence: 2,
    timestamp: '2026-12-28T10:00:10.000Z',
    payload: {
      status: 'ACCEPTED',
      assignedProviderId: 'PRV-01',
      assignedProviderName: 'Marcus Vance',
    },
    ...overrides,
  };
}

describe('event reconciler', () => {
  it('accepts strictly newer events and ignores duplicate eventId', () => {
    const initial = createReconcilerState();
    const first = reconcileLiveEvent(initial, makeProviderEvent({ eventId: 'evt-1', sequence: 2 }));
    expect(first.accepted).toBe(true);

    const dup = reconcileLiveEvent(
      first.state,
      makeProviderEvent({ eventId: 'evt-1', sequence: 3, timestamp: '2026-12-28T10:00:20.000Z' }),
    );
    expect(dup.accepted).toBe(false);
    if (!dup.accepted) {
      expect(dup.reason).toBe('duplicate');
    }
    expect(dup.state).toBe(first.state);
  });

  it('ignores events with outdated sequence (<= watermark.sequence)', () => {
    const initial = createReconcilerState();
    const first = reconcileLiveEvent(initial, makeProviderEvent({ eventId: 'evt-5', sequence: 5 }));
    expect(first.accepted).toBe(true);

    const sameSeq = reconcileLiveEvent(
      first.state,
      makeProviderEvent({ eventId: 'evt-6', sequence: 5, timestamp: '2026-12-28T10:00:20.000Z' }),
    );
    expect(sameSeq.accepted).toBe(false);
    if (!sameSeq.accepted) {
      expect(sameSeq.reason).toBe('outdated');
    }

    const lowerSeq = reconcileLiveEvent(
      first.state,
      makeProviderEvent({ eventId: 'evt-7', sequence: 4, timestamp: '2026-12-28T10:00:30.000Z' }),
    );
    expect(lowerSeq.accepted).toBe(false);
    if (!lowerSeq.accepted) {
      expect(lowerSeq.reason).toBe('outdated');
    }
  });

  it('ignores events with outdated timestamp even when sequence is higher', () => {
    const initial = createReconcilerState();
    const first = reconcileLiveEvent(
      initial,
      makeProviderEvent({
        eventId: 'evt-10',
        sequence: 5,
        timestamp: '2026-12-28T10:01:00.000Z',
      }),
    );
    expect(first.accepted).toBe(true);

    const olderTs = reconcileLiveEvent(
      first.state,
      makeProviderEvent({
        eventId: 'evt-11',
        sequence: 6,
        timestamp: '2026-12-28T10:00:55.000Z',
      }),
    );
    expect(olderTs.accepted).toBe(false);
    if (!olderTs.accepted) {
      expect(olderTs.reason).toBe('outdated');
    }
  });

  it('isolates watermarks per entity across multiple providers and requests', () => {
    let state = createReconcilerState();

    const r1 = reconcileLiveEvent(
      state,
      makeProviderEvent({ eventId: 'e1', entityId: 'PRV-01', sequence: 10 }),
    );
    expect(r1.accepted).toBe(true);
    state = r1.state;

    // Lower sequence on a different provider is accepted
    const r2 = reconcileLiveEvent(
      state,
      makeProviderEvent({ eventId: 'e2', entityId: 'PRV-02', sequence: 2 }),
    );
    expect(r2.accepted).toBe(true);
    state = r2.state;

    // Request entity with same numeric sequence is independent of provider entities
    const r3 = reconcileLiveEvent(
      state,
      makeRequestEvent({ eventId: 'e3', entityId: 'REQ-1001', sequence: 2 }),
    );
    expect(r3.accepted).toBe(true);
    state = r3.state;

    // Outdated event for PRV-01 is still rejected
    const r4 = reconcileLiveEvent(
      state,
      makeProviderEvent({ eventId: 'e4', entityId: 'PRV-01', sequence: 9 }),
    );
    expect(r4.accepted).toBe(false);
  });

  it('evicts oldest eventIds in FIFO order when exceeding maxSeenIds', () => {
    let state = createReconcilerState(2);

    const a = reconcileLiveEvent(state, makeProviderEvent({ eventId: 'evt-a', sequence: 1 }));
    expect(a.accepted).toBe(true);
    state = a.state;

    const b = reconcileLiveEvent(state, makeProviderEvent({ eventId: 'evt-b', sequence: 2 }));
    expect(b.accepted).toBe(true);
    state = b.state;

    const c = reconcileLiveEvent(state, makeProviderEvent({ eventId: 'evt-c', sequence: 3 }));
    expect(c.accepted).toBe(true);
    state = c.state;

    expect(state.seenEventIds).toEqual(['evt-b', 'evt-c']);
    expect(state.seenSet.has('evt-a')).toBe(false);
    expect(state.seenSet.has('evt-b')).toBe(true);
    expect(state.seenSet.has('evt-c')).toBe(true);

    // evt-b is still seen -> duplicate
    const dupB = reconcileLiveEvent(state, makeProviderEvent({ eventId: 'evt-b', sequence: 4 }));
    expect(dupB.accepted).toBe(false);
    if (!dupB.accepted) {
      expect(dupB.reason).toBe('duplicate');
    }

    // evt-a was evicted -> accepted if sequence/timestamp are strictly newer
    const reusedA = reconcileLiveEvent(state, makeProviderEvent({ eventId: 'evt-a', sequence: 4 }));
    expect(reusedA.accepted).toBe(true);
  });

  it('syncWatermarksFromSnapshot advances watermarks upward and never regresses', () => {
    let state = createReconcilerState();
    const initialEvent = reconcileLiveEvent(
      state,
      makeProviderEvent({
        eventId: 'evt-hi',
        entityId: 'PRV-01',
        sequence: 10,
        timestamp: '2026-12-28T10:05:00.000Z',
      }),
    );
    state = initialEvent.state;

    const providers: Provider[] = [
      {
        id: 'PRV-01',
        name: 'Marcus Vance',
        status: 'AVAILABLE',
        location: { lat: 37.78, lng: -122.41 },
        activeRequestId: null,
        lastLocationAt: '2026-12-28T10:02:00.000Z',
        sequence: 5, // Lower than current watermark (10)
      },
      {
        id: 'PRV-02',
        name: 'Priya Nair',
        status: 'EN_ROUTE',
        location: { lat: 37.77, lng: -122.42 },
        activeRequestId: 'REQ-1011',
        lastLocationAt: '2026-12-28T10:04:00.000Z',
        sequence: 8,
      },
    ];

    const requests: ServiceRequest[] = [
      {
        id: 'REQ-1001',
        customerName: 'Apex Medical Labs',
        assignedProviderId: null,
        assignedProviderName: null,
        status: 'PENDING',
        pickup: { lat: 37.78, lng: -122.4 },
        destination: { lat: 37.75, lng: -122.43 },
        createdAt: '2026-12-28T09:30:00.000Z',
        updatedAt: '2026-12-28T10:04:00.000Z',
        sequence: 4,
      },
    ];

    const synced = syncWatermarksFromSnapshot(state, providers, requests);

    // PRV-01 did not regress from 10 to 5
    expect(synced.watermarks.get('provider:PRV-01')).toEqual({
      sequence: 10,
      timestampMs: Date.parse('2026-12-28T10:05:00.000Z'),
    });

    // PRV-02 and REQ-1001 advanced to snapshot levels
    expect(synced.watermarks.get('provider:PRV-02')?.sequence).toBe(8);
    expect(synced.watermarks.get('request:REQ-1001')?.sequence).toBe(4);

    // Event at sequence 8 for PRV-02 is now rejected as outdated
    const stalePrv2 = reconcileLiveEvent(
      synced,
      makeProviderEvent({
        eventId: 'evt-old-prv2',
        entityId: 'PRV-02',
        sequence: 8,
        timestamp: '2026-12-28T10:04:01.000Z',
      }),
    );
    expect(stalePrv2.accepted).toBe(false);
    if (!stalePrv2.accepted) {
      expect(stalePrv2.reason).toBe('outdated');
    }
  });
});

describe('staleness utilities', () => {
  const nowMs = Date.parse('2026-12-28T10:01:00.000Z');
  const thresholdMs = 20_000;

  it('classifies locations strictly beyond threshold or with invalid timestamps as stale', () => {
    expect(isLocationStale('2026-12-28T10:00:45.000Z', thresholdMs, nowMs)).toBe(false);
    expect(isLocationStale('2026-12-28T10:00:40.000Z', thresholdMs, nowMs)).toBe(false);
    expect(isLocationStale('2026-12-28T10:00:39.999Z', thresholdMs, nowMs)).toBe(true);
    expect(isLocationStale('not-a-timestamp', thresholdMs, nowMs)).toBe(true);
  });

  it('returns the set of stale provider IDs', () => {
    const providers: Provider[] = [
      {
        id: 'PRV-01',
        name: 'Marcus Vance',
        status: 'AVAILABLE',
        location: { lat: 37.78, lng: -122.41 },
        activeRequestId: null,
        lastLocationAt: '2026-12-28T10:00:55.000Z',
        sequence: 2,
      },
      {
        id: 'PRV-03',
        name: 'Hannah Brooks',
        status: 'BUSY',
        location: { lat: 37.75, lng: -122.45 },
        activeRequestId: 'REQ-1012',
        lastLocationAt: '2026-12-28T10:00:30.000Z',
        sequence: 2,
      },
      {
        id: 'PRV-06',
        name: 'Sofia Chen',
        status: 'OFFLINE',
        location: { lat: 37.73, lng: -122.47 },
        activeRequestId: null,
        lastLocationAt: '2026-12-28T09:59:00.000Z',
        sequence: 1,
      },
    ];

    const staleIds = getStaleProviderIds(providers, thresholdMs, nowMs);
    expect(Array.from(staleIds).sort()).toEqual(['PRV-03', 'PRV-06']);
  });
});
