import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/server/auth';
import { jsonError, jsonOk, zodFieldErrors } from '@/lib/server/http';
import { cancelPendingRequest } from '@/lib/server/store';
import { cancelRequestSchema } from '@/lib/validation';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = requireRole(request, 'ADMIN');
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;

  let rawBody: unknown = {};
  const text = await request.text();
  if (text.trim().length > 0) {
    try {
      rawBody = JSON.parse(text);
    } catch {
      return jsonError(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
    }
  }

  const parsed = cancelRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Invalid cancellation payload.',
      zodFieldErrors(parsed.error),
    );
  }

  const result = cancelPendingRequest(id, auth.session.user.name, parsed.data.reason);
  if (!result.ok) {
    const status = result.code === 'NOT_FOUND' ? 404 : 409;
    return jsonError(status, result.code, result.message);
  }

  return jsonOk({ item: result.item, summary: result.summary });
}
