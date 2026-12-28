import type { LiveEvent, Provider, ServiceRequest } from '@/types';

export interface EntityWatermark {
  sequence: number;
  timestampMs: number;
}

export interface ReconcilerState {
  seenEventIds: string[];
  seenSet: Set<string>;
  watermarks: Map<string, EntityWatermark>;
  maxSeenIds: number;
}

export type ReconcileResult =
  | { accepted: true; state: ReconcilerState; event: LiveEvent }
  | { accepted: false; state: ReconcilerState; reason: 'duplicate' | 'outdated' };

export function createReconcilerState(maxSeenIds = 500): ReconcilerState {
  return {
    seenEventIds: [],
    seenSet: new Set(),
    watermarks: new Map(),
    maxSeenIds: Math.max(1, maxSeenIds),
  };
}

function toTimestampMs(iso: string): number {
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function reconcileLiveEvent(state: ReconcilerState, event: LiveEvent): ReconcileResult {
  if (state.seenSet.has(event.eventId)) {
    return { accepted: false, state, reason: 'duplicate' };
  }

  const entityKey = `${event.entityType}:${event.entityId}`;
  const eventMs = toTimestampMs(event.timestamp);
  const previous = state.watermarks.get(entityKey);

  if (previous) {
    const isOlderSequence = event.sequence <= previous.sequence;
    const isOlderTimestamp = Number.isFinite(eventMs) && eventMs < previous.timestampMs;
    if (isOlderSequence || isOlderTimestamp) {
      return { accepted: false, state, reason: 'outdated' };
    }
  }

  const nextSeenEventIds = [...state.seenEventIds, event.eventId];
  const nextSeenSet = new Set(state.seenSet);
  nextSeenSet.add(event.eventId);

  while (nextSeenEventIds.length > state.maxSeenIds) {
    const evicted = nextSeenEventIds.shift();
    if (evicted !== undefined) {
      nextSeenSet.delete(evicted);
    }
  }

  const nextWatermarks = new Map(state.watermarks);
  nextWatermarks.set(entityKey, {
    sequence: event.sequence,
    timestampMs: Math.max(previous?.timestampMs ?? 0, Number.isFinite(eventMs) ? eventMs : 0),
  });

  return {
    accepted: true,
    state: {
      seenEventIds: nextSeenEventIds,
      seenSet: nextSeenSet,
      watermarks: nextWatermarks,
      maxSeenIds: state.maxSeenIds,
    },
    event,
  };
}

function advanceWatermark(
  watermarks: Map<string, EntityWatermark>,
  entityKey: string,
  sequence: number,
  timestampIso: string,
): void {
  const previous = watermarks.get(entityKey);
  const parsedMs = toTimestampMs(timestampIso);
  const nextMs = Number.isFinite(parsedMs) ? parsedMs : 0;

  if (!previous) {
    watermarks.set(entityKey, { sequence, timestampMs: nextMs });
    return;
  }

  watermarks.set(entityKey, {
    sequence: Math.max(previous.sequence, sequence),
    timestampMs: Math.max(previous.timestampMs, nextMs),
  });
}

export function syncWatermarksFromSnapshot(
  state: ReconcilerState,
  providers: Provider[],
  requests: ServiceRequest[],
): ReconcilerState {
  const nextWatermarks = new Map(state.watermarks);

  for (const provider of providers) {
    advanceWatermark(
      nextWatermarks,
      `provider:${provider.id}`,
      provider.sequence,
      provider.lastLocationAt,
    );
  }

  for (const request of requests) {
    advanceWatermark(
      nextWatermarks,
      `request:${request.id}`,
      request.sequence,
      request.updatedAt,
    );
  }

  return {
    seenEventIds: state.seenEventIds,
    seenSet: state.seenSet,
    watermarks: nextWatermarks,
    maxSeenIds: state.maxSeenIds,
  };
}
