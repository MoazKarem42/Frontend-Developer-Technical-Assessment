import type { Provider, ServiceRequest } from '@/types';
import {
  broadcastEvent,
  getStore,
  listProviders,
  nextEventId,
  updateProvider,
  updateRequestStatus,
} from './store';

interface SimulatorState {
  timer: ReturnType<typeof setInterval> | null;
  tickIndex: number;
}

declare global {
  var __opsSimulator: SimulatorState | undefined;
}

const DEFAULT_INTERVAL_MS = 3500;
const MIN_PENDING_REQUESTS = 4;

const METRO_BOUNDS = {
  minLat: 37.72,
  maxLat: 37.81,
  minLng: -122.49,
  maxLng: -122.38,
} as const;

const STEP_VECTORS: ReadonlyArray<{ dLat: number; dLng: number }> = [
  { dLat: 0.0012, dLng: 0.0016 },
  { dLat: 0.0015, dLng: -0.0011 },
  { dLat: -0.0013, dLng: -0.0014 },
  { dLat: -0.0009, dLng: 0.0018 },
  { dLat: 0.0017, dLng: 0.0007 },
  { dLat: -0.0014, dLng: 0.0009 },
  { dLat: 0.0008, dLng: -0.0017 },
  { dLat: -0.0011, dLng: -0.0008 },
];

function getSimulatorState(): SimulatorState {
  if (!globalThis.__opsSimulator) {
    globalThis.__opsSimulator = {
      timer: null,
      tickIndex: 0,
    };
  }
  return globalThis.__opsSimulator;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundCoord(value: number): number {
  return Number(value.toFixed(4));
}

function shouldSkipProviderUpdate(provider: Provider, tick: number): boolean {
  if (provider.id === 'PRV-06' || provider.status === 'OFFLINE') {
    return true;
  }
  // Periodically pause PRV-03 for 8 consecutive ticks (~28s at 3.5s interval)
  // so stale-location indicators (> 20s) naturally appear during review.
  if (provider.id === 'PRV-03') {
    const phase = (tick - 1) % 12;
    return phase >= 3 && phase <= 10;
  }
  return false;
}

function emitProviderUpdate(provider: Provider, eventTimestamp: string): void {
  broadcastEvent({
    eventId: nextEventId(),
    entityType: 'provider',
    entityId: provider.id,
    sequence: provider.sequence,
    timestamp: eventTimestamp,
    payload: {
      status: provider.status,
      location: provider.location,
      activeRequestId: provider.activeRequestId,
      lastLocationAt: provider.lastLocationAt,
    },
  });
}

function emitRequestUpdate(request: ServiceRequest): void {
  broadcastEvent({
    eventId: nextEventId(),
    entityType: 'request',
    entityId: request.id,
    sequence: request.sequence,
    timestamp: request.updatedAt,
    payload: {
      status: request.status,
      assignedProviderId: request.assignedProviderId,
      assignedProviderName: request.assignedProviderName,
      ...(request.cancellationReason ? { cancellationReason: request.cancellationReason } : {}),
      ...(request.cancelledBy ? { cancelledBy: request.cancelledBy } : {}),
    },
  });
}

function pickProviderForDispatch(providers: Provider[], tick: number): Provider | null {
  const active = providers.filter((p) => p.id !== 'PRV-06' && p.status !== 'OFFLINE');
  const available = active.filter((p) => p.status === 'AVAILABLE');
  const pool = available.length > 0 ? available : active;
  if (pool.length === 0) return null;
  return pool[tick % pool.length] ?? null;
}

function advanceOneRequest(tick: number): void {
  const requests = Array.from(getStore().requests.values());
  const providers = listProviders();

  const pending = requests
    .filter((req) => req.status === 'PENDING')
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id));

  if (pending.length > MIN_PENDING_REQUESTS) {
    const target = pending[0];
    const provider = pickProviderForDispatch(providers, tick);
    if (target && provider) {
      const updatedRequest = updateRequestStatus(target.id, 'ACCEPTED', {
        id: provider.id,
        name: provider.name,
      });
      const updatedProvider = updateProvider(provider.id, {
        status: 'EN_ROUTE',
        activeRequestId: target.id,
      });
      if (updatedRequest) {
        emitRequestUpdate(updatedRequest);
      }
      if (updatedProvider) {
        emitProviderUpdate(updatedProvider, new Date().toISOString());
      }
      return;
    }
  }

  const accepted = requests
    .filter((req) => req.status === 'ACCEPTED')
    .sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt) || a.id.localeCompare(b.id));

  const toComplete = accepted[0];
  if (!toComplete) return;

  const completedRequest = updateRequestStatus(toComplete.id, 'COMPLETED');
  let releasedProvider: Provider | null = null;

  if (toComplete.assignedProviderId) {
    const assigned = getStore().providers.get(toComplete.assignedProviderId);
    if (assigned && assigned.activeRequestId === toComplete.id && assigned.status !== 'OFFLINE') {
      releasedProvider = updateProvider(assigned.id, {
        status: 'AVAILABLE',
        activeRequestId: null,
      });
    }
  }

  if (completedRequest) {
    emitRequestUpdate(completedRequest);
  }
  if (releasedProvider) {
    emitProviderUpdate(releasedProvider, new Date().toISOString());
  }
}

export function tickSimulator(): void {
  const state = getSimulatorState();
  state.tickIndex += 1;
  const tick = state.tickIndex;

  const providers = listProviders();
  providers.forEach((provider, index) => {
    if (shouldSkipProviderUpdate(provider, tick)) {
      return;
    }

    const step = STEP_VECTORS[(tick + index) % STEP_VECTORS.length] ?? { dLat: 0.001, dLng: 0.001 };
    const nextLocation = {
      lat: roundCoord(clamp(provider.location.lat + step.dLat, METRO_BOUNDS.minLat, METRO_BOUNDS.maxLat)),
      lng: roundCoord(clamp(provider.location.lng + step.dLng, METRO_BOUNDS.minLng, METRO_BOUNDS.maxLng)),
    };

    const nowIso = new Date().toISOString();
    const updated = updateProvider(provider.id, {
      location: nextLocation,
      lastLocationAt: nowIso,
    });
    if (updated) {
      emitProviderUpdate(updated, nowIso);
    }
  });

  if (tick % 3 === 0) {
    advanceOneRequest(tick);
  }
}

export function startSimulator(intervalMs: number = DEFAULT_INTERVAL_MS): void {
  const state = getSimulatorState();
  if (state.timer !== null) {
    return;
  }

  state.timer = setInterval(() => {
    tickSimulator();
  }, intervalMs);

  // Prevent background interval from keeping short-lived processes or tests alive.
  state.timer.unref?.();
}

export function stopSimulator(): void {
  const state = getSimulatorState();
  if (state.timer !== null) {
    clearInterval(state.timer);
    state.timer = null;
  }
}

export function ensureSimulatorRunning(intervalMs: number = DEFAULT_INTERVAL_MS): void {
  if (!isSimulatorRunning()) {
    startSimulator(intervalMs);
  }
}

export function isSimulatorRunning(): boolean {
  return getSimulatorState().timer !== null;
}

export function resetSimulatorForTests(): void {
  stopSimulator();
  globalThis.__opsSimulator = {
    timer: null,
    tickIndex: 0,
  };
}
