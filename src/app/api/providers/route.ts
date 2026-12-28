import type { NextRequest } from 'next/server';
import type { ProvidersResponse } from '@/types';
import { requireSession } from '@/lib/server/auth';
import { STALE_LOCATION_THRESHOLD_MS } from '@/lib/server/config';
import { jsonOk } from '@/lib/server/http';
import { ensureSimulatorRunning } from '@/lib/server/simulator';
import { listProviders } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = requireSession(request);
  if (!auth.ok) {
    return auth.response;
  }

  if (process.env.NODE_ENV !== 'test') {
    ensureSimulatorRunning();
  }

  const payload: ProvidersResponse = {
    items: listProviders(),
    staleThresholdMs: STALE_LOCATION_THRESHOLD_MS,
    serverTime: new Date().toISOString(),
  };

  return jsonOk(payload);
}
