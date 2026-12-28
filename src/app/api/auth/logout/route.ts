import type { NextRequest } from 'next/server';
import { clearSessionCookie, revokeSession } from '@/lib/server/auth';
import { jsonOk } from '@/lib/server/http';

export async function POST(request: NextRequest) {
  revokeSession(request);
  const response = jsonOk<{ ok: true }>({ ok: true });
  clearSessionCookie(response);
  return response;
}
