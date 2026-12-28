import type { NextRequest } from 'next/server';
import type { SessionInfo } from '@/types';
import { clearSessionCookie, requireSession } from '@/lib/server/auth';
import { jsonOk } from '@/lib/server/http';

export async function GET(request: NextRequest) {
  const auth = requireSession(request);
  if (!auth.ok) {
    clearSessionCookie(auth.response);
    return auth.response;
  }

  return jsonOk<SessionInfo>({
    user: auth.session.user,
    expiresAt: auth.session.expiresAt,
  });
}
