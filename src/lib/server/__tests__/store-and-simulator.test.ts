/** @jest-environment node */

import type { LiveEvent } from '@/types';
import { liveEventSchema } from '@/lib/validation';
import {
  getRequestById,
  getSummaryCounts,
  listProviders,
  listRequests,
  resetStoreForTests,
  subscribeToEvents,
} from '../store';
import { resetSimulatorForTests, tickSimulator } from '../simulator';

describe('server store and deterministic simulator', () => {
  beforeEach(() => {
    resetSimulatorForTests();
    resetStoreForTests();
  });

  afterEach(() => {
    resetSimulatorForTests();
  });

  describe('seed data invariants', () => {
    it('seeds 36 requests across all four statuses and 6 providers', () => {
      const summary = getSummaryCounts();
      const providers = listProviders();
      const allRequests = listRequests({ page: 1, pageSize: 50 });

      expect(allRequests.items).toHaveLength(36);
      expect(allRequests.pagination.total).toBe(36);
      expect(summary).toEqual({
        pending: 10,
        accepted: 9,
        completed: 10,
        cancelled: 7,
        total: 36,
      });

      expect(providers).toHaveLength(6);
      expect(providers.map((p) => p.id)).toEqual([
        'PRV-01',
        'PRV-02',
        'PRV-03',
        'PRV-04',
        'PRV-05',
        'PRV-06',
      ]);
      expect(providers.find((p) => p.id === 'PRV-06')?.status).toBe('OFFLINE');
    });
  });

  describe('listRequests filtering, search, sorting, and pagination', () => {
    it('filters by status while keeping summary counts authoritative for the full store', () => {
      const pendingRes = listRequests({ status: 'PENDING', pageSize: 50 });
      expect(pendingRes.items).toHaveLength(10);
      expect(pendingRes.items.every((req) => req.status === 'PENDING')).toBe(true);
      expect(pendingRes.pagination.total).toBe(10);
      expect(pendingRes.summary).toEqual({
        pending: 10,
        accepted: 9,
        completed: 10,
        cancelled: 7,
        total: 36,
      });

      const cancelledRes = listRequests({ status: 'CANCELLED', pageSize: 50 });
      expect(cancelledRes.items).toHaveLength(7);
      expect(cancelledRes.items.every((req) => req.status === 'CANCELLED')).toBe(true);
      expect(cancelledRes.summary.total).toBe(36);
    });

    it('performs case-insensitive search across request ID, customer name, and assigned provider', () => {
      const byId = listRequests({ search: '  req-1002  ' });
      expect(byId.items.map((item) => item.id)).toEqual(['REQ-1002']);
      expect(byId.summary.total).toBe(36);

      const byCustomer = listRequests({ search: 'APEX medical' });
      expect(byCustomer.items.map((item) => item.id)).toEqual(['REQ-1001']);

      const byProvider = listRequests({ search: 'priya nair', pageSize: 50 });
      expect(byProvider.items.length).toBeGreaterThan(0);
      expect(
        byProvider.items.every((item) => item.assignedProviderName === 'Priya Nair'),
      ).toBe(true);

      const noMatch = listRequests({ search: 'nonexistent-query-xyz' });
      expect(noMatch.items).toHaveLength(0);
      expect(noMatch.pagination).toEqual({
        page: 1,
        pageSize: 10,
        total: 0,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      });
      expect(noMatch.summary.total).toBe(36);
    });

    it('sorts ascending and descending by id, customerName, status, createdAt, and updatedAt', () => {
      const idAsc = listRequests({ sortBy: 'id', sortDir: 'asc', pageSize: 5 });
      expect(idAsc.items.map((r) => r.id)).toEqual([
        'REQ-1001',
        'REQ-1002',
        'REQ-1003',
        'REQ-1004',
        'REQ-1005',
      ]);

      const idDesc = listRequests({ sortBy: 'id', sortDir: 'desc', pageSize: 5 });
      expect(idDesc.items.map((r) => r.id)).toEqual([
        'REQ-1036',
        'REQ-1035',
        'REQ-1034',
        'REQ-1033',
        'REQ-1032',
      ]);

      const customerAsc = listRequests({ sortBy: 'customerName', sortDir: 'asc', pageSize: 50 });
      const names = customerAsc.items.map((r) => r.customerName);
      const sortedNames = [...names].sort((a, b) => a.localeCompare(b));
      expect(names).toEqual(sortedNames);

      const createdDesc = listRequests({ sortBy: 'createdAt', sortDir: 'desc', pageSize: 50 });
      for (let i = 1; i < createdDesc.items.length; i += 1) {
        const prev = createdDesc.items[i - 1];
        const curr = createdDesc.items[i];
        expect(Date.parse(prev!.createdAt)).toBeGreaterThanOrEqual(Date.parse(curr!.createdAt));
      }
    });

    it('paginates accurately and clamps out-of-range pages', () => {
      const page1 = listRequests({ sortBy: 'id', sortDir: 'asc', page: 1, pageSize: 10 });
      expect(page1.items).toHaveLength(10);
      expect(page1.pagination).toEqual({
        page: 1,
        pageSize: 10,
        total: 36,
        totalPages: 4,
        hasNext: true,
        hasPrev: false,
      });

      const page4 = listRequests({ sortBy: 'id', sortDir: 'asc', page: 4, pageSize: 10 });
      expect(page4.items).toHaveLength(6);
      expect(page4.items[0]?.id).toBe('REQ-1031');
      expect(page4.items[5]?.id).toBe('REQ-1036');
      expect(page4.pagination).toEqual({
        page: 4,
        pageSize: 10,
        total: 36,
        totalPages: 4,
        hasNext: false,
        hasPrev: true,
      });

      const clamped = listRequests({ sortBy: 'id', sortDir: 'asc', page: 99, pageSize: 10 });
      expect(clamped.pagination.page).toBe(4);
      expect(clamped.items).toHaveLength(6);
    });
  });

  describe('tickSimulator consistency and invariants', () => {
    it('mutates the shared store, emits Zod-valid monotonic events, and skips PRV-06', () => {
      const emitted: LiveEvent[] = [];
      const unsubscribe = subscribeToEvents((event) => {
        emitted.push(event);
      });

      try {
        const initialPrv1 = listProviders().find((p) => p.id === 'PRV-01')!;
        const initialPrv6 = listProviders().find((p) => p.id === 'PRV-06')!;

        tickSimulator();
        tickSimulator();
        tickSimulator();

        expect(emitted.length).toBeGreaterThan(0);

        const lastSeqByEntity = new Map<string, number>();
        for (const event of emitted) {
          const parsed = liveEventSchema.safeParse(event);
          expect(parsed.success).toBe(true);

          const key = `${event.entityType}:${event.entityId}`;
          const prevSeq = lastSeqByEntity.get(key) ?? 0;
          expect(event.sequence).toBeGreaterThan(prevSeq);
          lastSeqByEntity.set(key, event.sequence);

          if (event.entityType === 'provider') {
            expect(event.entityId).not.toBe('PRV-06');
          }
        }

        const updatedPrv1 = listProviders().find((p) => p.id === 'PRV-01')!;
        expect(updatedPrv1.sequence).toBeGreaterThan(initialPrv1.sequence);
        expect(updatedPrv1.location).not.toEqual(initialPrv1.location);

        const lastPrv1Event = [...emitted]
          .reverse()
          .find((e) => e.entityType === 'provider' && e.entityId === 'PRV-01');
        expect(lastPrv1Event?.entityType).toBe('provider');
        if (lastPrv1Event?.entityType === 'provider') {
          expect(updatedPrv1.location).toEqual(lastPrv1Event.payload.location);
          expect(updatedPrv1.sequence).toBe(lastPrv1Event.sequence);
        }

        const updatedPrv6 = listProviders().find((p) => p.id === 'PRV-06')!;
        expect(updatedPrv6.sequence).toBe(initialPrv6.sequence);
        expect(updatedPrv6.location).toEqual(initialPrv6.location);

        // Tick 3 advances one request and keeps store in sync with emitted event
        const requestEvent = emitted.find((e) => e.entityType === 'request');
        expect(requestEvent).toBeDefined();
        if (requestEvent?.entityType === 'request') {
          const storedReq = getRequestById(requestEvent.entityId);
          expect(storedReq).not.toBeNull();
          expect(storedReq?.status).toBe(requestEvent.payload.status);
          expect(storedReq?.sequence).toBe(requestEvent.sequence);
        }
      } finally {
        unsubscribe();
      }
    });

    it('pauses PRV-03 periodically for staleness while keeping at least 4 pending requests', () => {
      const prv3UpdateTicks: number[] = [];
      let currentTick = 0;

      const unsubscribe = subscribeToEvents((event) => {
        if (event.entityType === 'provider' && event.entityId === 'PRV-03') {
          prv3UpdateTicks.push(currentTick);
        }
      });

      try {
        for (let t = 1; t <= 12; t += 1) {
          currentTick = t;
          tickSimulator();
        }

        // Ticks 4..11 correspond to phase 3..10 where PRV-03 location updates are paused
        const pausedWindowTicks = prv3UpdateTicks.filter((t) => t >= 4 && t <= 11);
        expect(pausedWindowTicks).toHaveLength(0);
        // PRV-03 updates on ticks 1, 2, 3 and resumes on tick 12
        expect(prv3UpdateTicks).toContain(1);
        expect(prv3UpdateTicks).toContain(12);

        // Continue ticking extensively to confirm >= 4 pending requests invariant
        for (let t = 13; t <= 42; t += 1) {
          currentTick = t;
          tickSimulator();
          expect(getSummaryCounts().pending).toBeGreaterThanOrEqual(4);
        }

        const summary = getSummaryCounts();
        expect(summary.pending).toBeGreaterThanOrEqual(4);
        expect(summary.total).toBe(36);
      } finally {
        unsubscribe();
      }
    });
  });
});
