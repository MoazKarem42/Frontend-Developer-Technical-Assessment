import type {
  LiveEvent,
  PaginatedRequestsResponse,
  Provider,
  RequestSortField,
  RequestStatus,
  RequestSummaryCounts,
  RequestsQueryParams,
  ServiceRequest,
  UserRole,
} from '@/types';
import {
  createSeedProviders,
  createSeedRequests,
  createSeedUsers,
  type SeededUser,
} from './seed-data';

export interface StoredSession {
  sessionId: string;
  userId: string;
  role: UserRole;
  createdAtMs: number;
  expiresAtMs: number;
  revoked: boolean;
}

export type LiveEventListener = (event: LiveEvent) => void;

export interface OpsStore {
  users: SeededUser[];
  requests: Map<string, ServiceRequest>;
  providers: Map<string, Provider>;
  sessions: Map<string, StoredSession>;
  listeners: Set<LiveEventListener>;
  eventCounter: number;
}

export type CancelPendingRequestResult =
  | { ok: true; item: ServiceRequest; summary: RequestSummaryCounts }
  | { ok: false; code: 'NOT_FOUND' | 'CONFLICT'; message: string };

declare global {
  var __opsStore: OpsStore | undefined;
}

function buildFreshStore(): OpsStore {
  const nowMs = Date.now();
  const users = createSeedUsers();
  const providerList = createSeedProviders(nowMs);
  const requestList = createSeedRequests(providerList, nowMs);

  return {
    users,
    requests: new Map(requestList.map((item) => [item.id, item])),
    providers: new Map(providerList.map((item) => [item.id, item])),
    sessions: new Map(),
    listeners: new Set(),
    eventCounter: 0,
  };
}

export function getStore(): OpsStore {
  if (!globalThis.__opsStore) {
    globalThis.__opsStore = buildFreshStore();
  }
  return globalThis.__opsStore;
}

export function resetStoreForTests(): OpsStore {
  const fresh = buildFreshStore();
  globalThis.__opsStore = fresh;
  return fresh;
}

export function nextEventId(): string {
  const store = getStore();
  store.eventCounter += 1;
  return `evt-${store.eventCounter}`;
}

export function subscribeToEvents(listener: LiveEventListener): () => void {
  const store = getStore();
  store.listeners.add(listener);
  return () => {
    store.listeners.delete(listener);
  };
}

export function broadcastEvent(event: LiveEvent): void {
  const store = getStore();
  for (const listener of store.listeners) {
    try {
      listener(event);
    } catch {
      // Isolate failing listeners so remaining subscribers still receive events.
    }
  }
}

export function getSummaryCounts(): RequestSummaryCounts {
  const store = getStore();
  let pending = 0;
  let accepted = 0;
  let completed = 0;
  let cancelled = 0;

  for (const request of store.requests.values()) {
    if (request.status === 'PENDING') pending += 1;
    else if (request.status === 'ACCEPTED') accepted += 1;
    else if (request.status === 'COMPLETED') completed += 1;
    else if (request.status === 'CANCELLED') cancelled += 1;
  }

  return {
    pending,
    accepted,
    completed,
    cancelled,
    total: pending + accepted + completed + cancelled,
  };
}

function compareRequests(
  a: ServiceRequest,
  b: ServiceRequest,
  sortBy: RequestSortField,
  sortDir: 'asc' | 'desc',
): number {
  const multiplier = sortDir === 'asc' ? 1 : -1;
  let diff = 0;

  if (sortBy === 'createdAt' || sortBy === 'updatedAt') {
    diff = Date.parse(a[sortBy]) - Date.parse(b[sortBy]);
  } else {
    diff = a[sortBy].localeCompare(b[sortBy]);
  }

  if (diff === 0) {
    diff = a.id.localeCompare(b.id);
  }

  return diff * multiplier;
}

export function listRequests(params: RequestsQueryParams = {}): PaginatedRequestsResponse {
  const store = getStore();
  const search = params.search?.trim().toLowerCase() ?? '';
  const status = params.status ?? 'ALL';
  const sortBy = params.sortBy ?? 'updatedAt';
  const sortDir = params.sortDir ?? 'desc';
  const requestedPage = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 10));

  const filtered = Array.from(store.requests.values()).filter((req) => {
    if (status !== 'ALL' && req.status !== status) {
      return false;
    }
    if (!search) {
      return true;
    }
    return (
      req.id.toLowerCase().includes(search) ||
      req.customerName.toLowerCase().includes(search) ||
      (req.assignedProviderName?.toLowerCase().includes(search) ?? false)
    );
  });

  filtered.sort((a, b) => compareRequests(a, b, sortBy, sortDir));

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = total === 0 ? 1 : Math.min(requestedPage, totalPages);
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
    summary: getSummaryCounts(),
    serverTime: new Date().toISOString(),
  };
}

export function getRequestById(id: string): ServiceRequest | null {
  return getStore().requests.get(id) ?? null;
}

export function cancelPendingRequest(
  id: string,
  actorName: string,
  reason?: string,
): CancelPendingRequestResult {
  const store = getStore();
  const existing = store.requests.get(id);

  if (!existing) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: `Service request ${id} was not found.`,
    };
  }

  if (existing.status !== 'PENDING') {
    return {
      ok: false,
      code: 'CONFLICT',
      message: `Request ${id} cannot be cancelled because its status is ${existing.status}.`,
    };
  }

  const nowIso = new Date().toISOString();
  const trimmedReason = reason?.trim();

  const updated: ServiceRequest = {
    ...existing,
    status: 'CANCELLED',
    cancelledBy: actorName,
    ...(trimmedReason ? { cancellationReason: trimmedReason } : {}),
    updatedAt: nowIso,
    sequence: existing.sequence + 1,
  };

  store.requests.set(id, updated);

  if (existing.assignedProviderId) {
    const provider = store.providers.get(existing.assignedProviderId);
    if (provider && provider.activeRequestId === id) {
      const releasedProvider: Provider = {
        ...provider,
        activeRequestId: null,
        status: provider.status === 'OFFLINE' ? 'OFFLINE' : 'AVAILABLE',
        sequence: provider.sequence + 1,
      };
      store.providers.set(provider.id, releasedProvider);
      broadcastEvent({
        eventId: nextEventId(),
        entityType: 'provider',
        entityId: releasedProvider.id,
        sequence: releasedProvider.sequence,
        timestamp: nowIso,
        payload: {
          status: releasedProvider.status,
          location: releasedProvider.location,
          activeRequestId: releasedProvider.activeRequestId,
          lastLocationAt: releasedProvider.lastLocationAt,
        },
      });
    }
  }

  broadcastEvent({
    eventId: nextEventId(),
    entityType: 'request',
    entityId: updated.id,
    sequence: updated.sequence,
    timestamp: updated.updatedAt,
    payload: {
      status: updated.status,
      assignedProviderId: updated.assignedProviderId,
      assignedProviderName: updated.assignedProviderName,
      ...(updated.cancellationReason ? { cancellationReason: updated.cancellationReason } : {}),
      ...(updated.cancelledBy ? { cancelledBy: updated.cancelledBy } : {}),
    },
  });

  return {
    ok: true,
    item: updated,
    summary: getSummaryCounts(),
  };
}

export function listProviders(): Provider[] {
  return Array.from(getStore().providers.values());
}

export function updateProvider(
  id: string,
  patch: Partial<Pick<Provider, 'status' | 'location' | 'activeRequestId' | 'lastLocationAt'>>,
): Provider | null {
  const store = getStore();
  const existing = store.providers.get(id);
  if (!existing) {
    return null;
  }

  const updated: Provider = {
    ...existing,
    ...patch,
    lastLocationAt:
      patch.lastLocationAt ?? (patch.location ? new Date().toISOString() : existing.lastLocationAt),
    sequence: existing.sequence + 1,
  };

  store.providers.set(id, updated);
  return updated;
}

export function updateRequestStatus(
  id: string,
  nextStatus: RequestStatus,
  provider?: { id: string; name: string } | null,
): ServiceRequest | null {
  const store = getStore();
  const existing = store.requests.get(id);
  if (!existing) {
    return null;
  }

  const assignedProviderId =
    provider === undefined ? existing.assignedProviderId : (provider?.id ?? null);
  const assignedProviderName =
    provider === undefined ? existing.assignedProviderName : (provider?.name ?? null);

  const updated: ServiceRequest = {
    ...existing,
    status: nextStatus,
    assignedProviderId,
    assignedProviderName,
    updatedAt: new Date().toISOString(),
    sequence: existing.sequence + 1,
  };

  store.requests.set(id, updated);
  return updated;
}
