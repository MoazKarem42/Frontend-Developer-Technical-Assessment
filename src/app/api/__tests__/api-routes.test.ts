/** @jest-environment node */

import { NextRequest } from 'next/server';
import type { LiveEvent } from '@/types';
import { POST as loginPOST } from '@/app/api/auth/login/route';
import { GET as meGET } from '@/app/api/auth/me/route';
import { POST as logoutPOST } from '@/app/api/auth/logout/route';
import { GET as requestsGET } from '@/app/api/requests/route';
import { GET as requestDetailGET } from '@/app/api/requests/[id]/route';
import { POST as cancelRequestPOST } from '@/app/api/requests/[id]/cancel/route';
import { GET as providersGET } from '@/app/api/providers/route';
import { GET as eventsGET } from '@/app/api/events/route';
import { middleware } from '@/middleware';
import { expireSessionForTest, verifySignedCookie } from '@/lib/server/auth';
import { SESSION_COOKIE_NAME } from '@/lib/server/config';
import { resetSimulatorForTests, tickSimulator } from '@/lib/server/simulator';
import {
  broadcastEvent,
  getRequestById,
  resetStoreForTests,
  subscribeToEvents,
  updateProvider,
} from '@/lib/server/store';

function makeRequest(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    rawBody?: string;
    cookie?: string;
  } = {},
): NextRequest {
  const headers = new Headers();
  if (options.cookie) {
    headers.set('cookie', `${SESSION_COOKIE_NAME}=${options.cookie}`);
  }

  let body: string | undefined;
  if (options.rawBody !== undefined) {
    body = options.rawBody;
    headers.set('content-type', 'application/json');
  } else if (options.body !== undefined) {
    body = JSON.stringify(options.body);
    headers.set('content-type', 'application/json');
  }

  return new NextRequest(`http://localhost:3000${path}`, {
    method: options.method ?? 'GET',
    headers,
    ...(body !== undefined ? { body } : {}),
  });
}

async function loginAs(email: string, password: string): Promise<{
  cookie: string;
  sessionId: string;
  setCookieHeader: string | null;
}> {
  const res = await loginPOST(
    makeRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    }),
  );
  expect(res.status).toBe(200);
  const cookie = res.cookies.get(SESSION_COOKIE_NAME)?.value;
  expect(cookie).toBeTruthy();
  const sessionId = verifySignedCookie(cookie!);
  expect(sessionId).toBeTruthy();
  return {
    cookie: cookie!,
    sessionId: sessionId!,
    setCookieHeader: res.headers.get('set-cookie'),
  };
}

describe('API route handlers and middleware', () => {
  beforeEach(() => {
    resetSimulatorForTests();
    resetStoreForTests();
  });

  afterEach(() => {
    resetSimulatorForTests();
  });

  describe('Auth routes (/api/auth/login, /me, /logout)', () => {
    it('returns 400 on invalid login payload and 401 on invalid credentials', async () => {
      const invalidJsonRes = await loginPOST(
        makeRequest('/api/auth/login', { method: 'POST', rawBody: '{invalid' }),
      );
      expect(invalidJsonRes.status).toBe(400);
      const invalidJsonBody = await invalidJsonRes.json();
      expect(invalidJsonBody.error.code).toBe('VALIDATION_ERROR');

      const badFieldsRes = await loginPOST(
        makeRequest('/api/auth/login', {
          method: 'POST',
          body: { email: 'not-an-email', password: '' },
        }),
      );
      expect(badFieldsRes.status).toBe(400);
      const badFieldsBody = await badFieldsRes.json();
      expect(badFieldsBody.error.code).toBe('VALIDATION_ERROR');
      expect(badFieldsBody.error.details.email).toBeDefined();
      expect(badFieldsBody.error.details.password).toBeDefined();

      const wrongCredsRes = await loginPOST(
        makeRequest('/api/auth/login', {
          method: 'POST',
          body: { email: 'admin@serviceops.local', password: 'WrongPassword!' },
        }),
      );
      expect(wrongCredsRes.status).toBe(401);
      const wrongCredsBody = await wrongCredsRes.json();
      expect(wrongCredsBody.error.code).toBe('UNAUTHORIZED');
    });

    it('authenticates Admin and Viewer with HttpOnly cookie and resolves /api/auth/me', async () => {
      const admin = await loginAs('admin@serviceops.local', 'AdminOps!2026');
      expect(admin.setCookieHeader?.toLowerCase()).toContain('httponly');
      expect(admin.setCookieHeader?.toLowerCase()).toContain('samesite=lax');

      const adminMeRes = await meGET(makeRequest('/api/auth/me', { cookie: admin.cookie }));
      expect(adminMeRes.status).toBe(200);
      const adminMeBody = await adminMeRes.json();
      expect(adminMeBody.user.role).toBe('ADMIN');
      expect(adminMeBody.user.email).toBe('admin@serviceops.local');
      expect(adminMeBody.expiresAt).toBeTruthy();

      const viewer = await loginAs('viewer@serviceops.local', 'ViewerOps!2026');
      expect(viewer.setCookieHeader?.toLowerCase()).toContain('httponly');

      const viewerMeRes = await meGET(makeRequest('/api/auth/me', { cookie: viewer.cookie }));
      expect(viewerMeRes.status).toBe(200);
      const viewerMeBody = await viewerMeRes.json();
      expect(viewerMeBody.user.role).toBe('VIEWER');
    });

    it('rejects missing, tampered, expired, and logged-out sessions on /api/auth/me', async () => {
      const missingRes = await meGET(makeRequest('/api/auth/me'));
      expect(missingRes.status).toBe(401);
      expect((await missingRes.json()).error.code).toBe('UNAUTHORIZED');

      const tamperedRes = await meGET(
        makeRequest('/api/auth/me', {
          cookie: '00000000-0000-0000-0000-000000000000.' + 'a'.repeat(64),
        }),
      );
      expect(tamperedRes.status).toBe(401);
      expect((await tamperedRes.json()).error.code).toBe('UNAUTHORIZED');
      expect(tamperedRes.headers.get('set-cookie')).toContain('Max-Age=0');

      const admin = await loginAs('admin@serviceops.local', 'AdminOps!2026');
      expect(expireSessionForTest(admin.sessionId)).toBe(true);

      const expiredRes = await meGET(makeRequest('/api/auth/me', { cookie: admin.cookie }));
      expect(expiredRes.status).toBe(401);
      expect((await expiredRes.json()).error.code).toBe('SESSION_EXPIRED');
      expect(expiredRes.headers.get('set-cookie')).toContain('Max-Age=0');

      const freshViewer = await loginAs('viewer@serviceops.local', 'ViewerOps!2026');
      const logoutRes = await logoutPOST(
        makeRequest('/api/auth/logout', { method: 'POST', cookie: freshViewer.cookie }),
      );
      expect(logoutRes.status).toBe(200);
      expect(await logoutRes.json()).toEqual({ ok: true });
      expect(logoutRes.headers.get('set-cookie')).toContain('Max-Age=0');

      const afterLogoutRes = await meGET(
        makeRequest('/api/auth/me', { cookie: freshViewer.cookie }),
      );
      expect(afterLogoutRes.status).toBe(401);
      expect((await afterLogoutRes.json()).error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('Requests routes (/api/requests and /api/requests/[id])', () => {
    it('enforces auth, validates query params, and returns filtered/sorted/paginated results', async () => {
      const unauthRes = await requestsGET(makeRequest('/api/requests'));
      expect(unauthRes.status).toBe(401);

      const viewer = await loginAs('viewer@serviceops.local', 'ViewerOps!2026');

      const badQueryRes = await requestsGET(
        makeRequest('/api/requests?status=INVALID&page=0', { cookie: viewer.cookie }),
      );
      expect(badQueryRes.status).toBe(400);
      expect((await badQueryRes.json()).error.code).toBe('VALIDATION_ERROR');

      const okRes = await requestsGET(
        makeRequest('/api/requests?status=PENDING&sortBy=id&sortDir=asc&page=2&pageSize=4', {
          cookie: viewer.cookie,
        }),
      );
      expect(okRes.status).toBe(200);
      const body = await okRes.json();
      expect(body.items.map((r: { id: string }) => r.id)).toEqual([
        'REQ-1005',
        'REQ-1006',
        'REQ-1007',
        'REQ-1008',
      ]);
      expect(body.pagination).toEqual({
        page: 2,
        pageSize: 4,
        total: 10,
        totalPages: 3,
        hasNext: true,
        hasPrev: true,
      });
      expect(body.summary.total).toBe(36);
    });

    it('returns 200 for valid request ID and 404 for unknown ID', async () => {
      const unauthRes = await requestDetailGET(makeRequest('/api/requests/REQ-1001'), {
        params: Promise.resolve({ id: 'REQ-1001' }),
      });
      expect(unauthRes.status).toBe(401);

      const viewer = await loginAs('viewer@serviceops.local', 'ViewerOps!2026');

      const okRes = await requestDetailGET(
        makeRequest('/api/requests/REQ-1001', { cookie: viewer.cookie }),
        { params: Promise.resolve({ id: 'REQ-1001' }) },
      );
      expect(okRes.status).toBe(200);
      const okBody = await okRes.json();
      expect(okBody.item.id).toBe('REQ-1001');
      expect(okBody.item.customerName).toBe('Apex Medical Labs');

      const notFoundRes = await requestDetailGET(
        makeRequest('/api/requests/REQ-9999', { cookie: viewer.cookie }),
        { params: Promise.resolve({ id: 'REQ-9999' }) },
      );
      expect(notFoundRes.status).toBe(404);
      expect((await notFoundRes.json()).error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/requests/[id]/cancel', () => {
    it('enforces 401 unauth, 401 SESSION_EXPIRED, and 403 FORBIDDEN for Viewer without mutating store', async () => {
      const unauthRes = await cancelRequestPOST(
        makeRequest('/api/requests/REQ-1001/cancel', { method: 'POST' }),
        { params: Promise.resolve({ id: 'REQ-1001' }) },
      );
      expect(unauthRes.status).toBe(401);

      const admin = await loginAs('admin@serviceops.local', 'AdminOps!2026');
      expireSessionForTest(admin.sessionId);
      const expiredRes = await cancelRequestPOST(
        makeRequest('/api/requests/REQ-1001/cancel', { method: 'POST', cookie: admin.cookie }),
        { params: Promise.resolve({ id: 'REQ-1001' }) },
      );
      expect(expiredRes.status).toBe(401);
      expect((await expiredRes.json()).error.code).toBe('SESSION_EXPIRED');

      const viewer = await loginAs('viewer@serviceops.local', 'ViewerOps!2026');
      const before = getRequestById('REQ-1001');
      const forbiddenRes = await cancelRequestPOST(
        makeRequest('/api/requests/REQ-1001/cancel', {
          method: 'POST',
          cookie: viewer.cookie,
          body: { reason: 'Viewer attempt' },
        }),
        { params: Promise.resolve({ id: 'REQ-1001' }) },
      );
      expect(forbiddenRes.status).toBe(403);
      expect((await forbiddenRes.json()).error.code).toBe('FORBIDDEN');

      const after = getRequestById('REQ-1001');
      expect(after).toEqual(before);
      expect(after?.status).toBe('PENDING');
    });

    it('returns 404 for unknown ID and 409 CONFLICT for ACCEPTED, COMPLETED, and CANCELLED requests', async () => {
      const admin = await loginAs('admin@serviceops.local', 'AdminOps!2026');

      const notFoundRes = await cancelRequestPOST(
        makeRequest('/api/requests/REQ-4040/cancel', { method: 'POST', cookie: admin.cookie }),
        { params: Promise.resolve({ id: 'REQ-4040' }) },
      );
      expect(notFoundRes.status).toBe(404);
      expect((await notFoundRes.json()).error.code).toBe('NOT_FOUND');

      for (const nonPendingId of ['REQ-1011', 'REQ-1020', 'REQ-1030']) {
        const conflictRes = await cancelRequestPOST(
          makeRequest(`/api/requests/${nonPendingId}/cancel`, {
            method: 'POST',
            cookie: admin.cookie,
          }),
          { params: Promise.resolve({ id: nonPendingId }) },
        );
        expect(conflictRes.status).toBe(409);
        expect((await conflictRes.json()).error.code).toBe('CONFLICT');
      }
    });

    it('cancels a PENDING request as Admin, updates summary, releases active provider, and broadcasts events', async () => {
      const admin = await loginAs('admin@serviceops.local', 'AdminOps!2026');

      // Attach PRV-01 actively to REQ-1001 to verify provider release + event broadcast
      updateProvider('PRV-01', { status: 'EN_ROUTE', activeRequestId: 'REQ-1001' });

      const events: LiveEvent[] = [];
      const unsubscribe = subscribeToEvents((evt) => events.push(evt));

      try {
        const res = await cancelRequestPOST(
          makeRequest('/api/requests/REQ-1001/cancel', {
            method: 'POST',
            cookie: admin.cookie,
            body: { reason: 'Customer cancelled prior to dispatch' },
          }),
          { params: Promise.resolve({ id: 'REQ-1001' }) },
        );

        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.item.id).toBe('REQ-1001');
        expect(body.item.status).toBe('CANCELLED');
        expect(body.item.cancellationReason).toBe('Customer cancelled prior to dispatch');
        expect(body.item.cancelledBy).toBe('Elena Rostova');
        expect(body.summary).toEqual({
          pending: 9,
          accepted: 9,
          completed: 10,
          cancelled: 8,
          total: 36,
        });

        const stored = getRequestById('REQ-1001');
        expect(stored?.status).toBe('CANCELLED');

        const providerEvent = events.find(
          (e) => e.entityType === 'provider' && e.entityId === 'PRV-01',
        );
        expect(providerEvent).toBeDefined();
        if (providerEvent?.entityType === 'provider') {
          expect(providerEvent.payload.status).toBe('AVAILABLE');
          expect(providerEvent.payload.activeRequestId).toBeNull();
        }

        const requestEvent = events.find(
          (e) => e.entityType === 'request' && e.entityId === 'REQ-1001',
        );
        expect(requestEvent).toBeDefined();
        if (requestEvent?.entityType === 'request') {
          expect(requestEvent.payload.status).toBe('CANCELLED');
          expect(requestEvent.payload.cancelledBy).toBe('Elena Rostova');
          expect(requestEvent.payload.cancellationReason).toBe(
            'Customer cancelled prior to dispatch',
          );
        }
      } finally {
        unsubscribe();
      }
    });

    it('returns 400 VALIDATION_ERROR on malformed JSON body', async () => {
      const admin = await loginAs('admin@serviceops.local', 'AdminOps!2026');

      const res = await cancelRequestPOST(
        makeRequest('/api/requests/REQ-1001/cancel', {
          method: 'POST',
          cookie: admin.cookie,
          rawBody: '{not-valid-json',
        }),
        { params: Promise.resolve({ id: 'REQ-1001' }) },
      );

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(getRequestById('REQ-1001')?.status).toBe('PENDING');
    });
  });

  describe('GET /api/events', () => {
    it('rejects unauthenticated requests, streams SSE headers, and closes on session revocation', async () => {
      const unauthRes = await eventsGET(makeRequest('/api/events'));
      expect(unauthRes.status).toBe(401);
      expect((await unauthRes.json()).error.code).toBe('UNAUTHORIZED');

      const viewer = await loginAs('viewer@serviceops.local', 'ViewerOps!2026');
      const controller = new AbortController();
      const req = new NextRequest('http://localhost:3000/api/events', {
        method: 'GET',
        headers: { cookie: `${SESSION_COOKIE_NAME}=${viewer.cookie}` },
        signal: controller.signal,
      });

      const res = await eventsGET(req);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/event-stream');
      expect(res.headers.get('cache-control')).toContain('no-cache');
      expect(res.body).not.toBeNull();

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();

      const initialChunk = await reader.read();
      expect(initialChunk.done).toBe(false);
      expect(decoder.decode(initialChunk.value)).toContain(': connected');

      // Revoke session via logout, then emit an event — stream should terminate cleanly.
      const logoutRes = await logoutPOST(
        makeRequest('/api/auth/logout', { method: 'POST', cookie: viewer.cookie }),
      );
      expect(logoutRes.status).toBe(200);

      broadcastEvent({
        eventId: 'evt-after-revoke',
        entityType: 'provider',
        entityId: 'PRV-01',
        sequence: 99,
        timestamp: new Date().toISOString(),
        payload: {
          status: 'AVAILABLE',
          location: { lat: 37.78, lng: -122.41 },
          activeRequestId: null,
        },
      });

      const remainingChunks: string[] = [];
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        remainingChunks.push(decoder.decode(chunk.value));
      }
      expect(remainingChunks.join('')).not.toContain('evt-after-revoke');
      controller.abort();
    });
  });

  describe('GET /api/providers', () => {
    it('enforces auth and returns 6 providers reflecting simulator state', async () => {
      const unauthRes = await providersGET(makeRequest('/api/providers'));
      expect(unauthRes.status).toBe(401);

      const viewer = await loginAs('viewer@serviceops.local', 'ViewerOps!2026');
      const beforeRes = await providersGET(makeRequest('/api/providers', { cookie: viewer.cookie }));
      expect(beforeRes.status).toBe(200);
      const beforeBody = await beforeRes.json();
      expect(beforeBody.items).toHaveLength(6);
      const prv1Before = beforeBody.items.find((p: { id: string }) => p.id === 'PRV-01');

      tickSimulator();

      const afterRes = await providersGET(makeRequest('/api/providers', { cookie: viewer.cookie }));
      expect(afterRes.status).toBe(200);
      const afterBody = await afterRes.json();
      const prv1After = afterBody.items.find((p: { id: string }) => p.id === 'PRV-01');
      expect(prv1After.sequence).toBe(prv1Before.sequence + 1);
      expect(prv1After.location).not.toEqual(prv1Before.location);
    });
  });

  describe('middleware route protection', () => {
    it('redirects unauthenticated / to /login?next=%2F and allows valid cookie shape', () => {
      const unauthRes = middleware(makeRequest('/'));
      expect(unauthRes.status).toBe(307);
      expect(unauthRes.headers.get('location')).toBe('http://localhost:3000/login?next=%2F');

      const malformedRes = middleware(makeRequest('/', { cookie: 'invalid-no-dot' }));
      expect(malformedRes.status).toBe(307);
      expect(malformedRes.headers.get('location')).toBe('http://localhost:3000/login?next=%2F');

      const validShapeRes = middleware(makeRequest('/', { cookie: 'session-123.abcdef0123' }));
      expect(validShapeRes.status).toBe(200);
      expect(validShapeRes.headers.get('x-middleware-next')).toBe('1');
    });
  });
});
