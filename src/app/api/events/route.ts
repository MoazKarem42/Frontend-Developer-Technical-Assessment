import type { NextRequest } from 'next/server';
import { getActiveSessionStatus, requireSession } from '@/lib/server/auth';
import { ensureSimulatorRunning } from '@/lib/server/simulator';
import { subscribeToEvents } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

const HEARTBEAT_INTERVAL_MS = 15_000;
const MAX_TIMEOUT_MS = 2_147_483_647;

export async function GET(request: NextRequest) {
  const auth = requireSession(request);
  if (!auth.ok) {
    return auth.response;
  }

  if (process.env.NODE_ENV !== 'test') {
    ensureSimulatorRunning();
  }

  const sessionId = auth.session.sessionId;
  const expiresAtMs = Date.parse(auth.session.expiresAt);
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
      let expiryTimer: ReturnType<typeof setTimeout> | null = null;
      let unsubscribe = () => {};

      const handleAbort = () => {
        cleanup();
      };

      cleanup = () => {
        if (closed) return;
        closed = true;
        if (heartbeatTimer !== null) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        if (expiryTimer !== null) {
          clearTimeout(expiryTimer);
          expiryTimer = null;
        }
        unsubscribe();
        request.signal.removeEventListener('abort', handleAbort);
        try {
          controller.close();
        } catch {
          // Stream may already be closed by the client.
        }
      };

      const ensureSessionActive = (): boolean => {
        if (closed) return false;
        const status = getActiveSessionStatus(sessionId);
        if (!status.active) {
          cleanup();
          return false;
        }
        return true;
      };

      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      if (request.signal.aborted || !ensureSessionActive()) {
        cleanup();
        return;
      }

      safeEnqueue(': connected\n\n');
      safeEnqueue('retry: 3000\n\n');

      const remainingMs = Number.isFinite(expiresAtMs) ? expiresAtMs - Date.now() : 0;
      expiryTimer = setTimeout(() => {
        cleanup();
      }, Math.min(MAX_TIMEOUT_MS, Math.max(0, remainingMs)));
      expiryTimer.unref?.();

      unsubscribe = subscribeToEvents((event) => {
        if (!ensureSessionActive()) return;
        safeEnqueue(`event: update\ndata: ${JSON.stringify(event)}\n\n`);
      });

      heartbeatTimer = setInterval(() => {
        if (!ensureSessionActive()) return;
        safeEnqueue(': heartbeat\n\n');
      }, HEARTBEAT_INTERVAL_MS);

      heartbeatTimer.unref?.();
      request.signal.addEventListener('abort', handleAbort, { once: true });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
