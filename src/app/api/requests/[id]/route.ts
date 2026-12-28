import { NextRequest } from 'next/server';
import { requireSession } from '@/lib/server/auth';
import { jsonError, jsonOk } from '@/lib/server/http';
import { getRequestById } from '@/lib/server/store';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = requireSession(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  const item = getRequestById(id);

  if (!item) {
    return jsonError(404, 'NOT_FOUND', `Service request ${id} was not found.`);
  }

  return jsonOk({ item, serverTime: new Date().toISOString() });
}
