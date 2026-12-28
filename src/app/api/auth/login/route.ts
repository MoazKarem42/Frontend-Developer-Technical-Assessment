import type { NextRequest } from 'next/server';
import type { SessionInfo } from '@/types';
import { authenticateUser, createSession, revokeSession, setSessionCookie } from '@/lib/server/auth';
import { jsonError, jsonOk, zodFieldErrors } from '@/lib/server/http';
import { loginSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Please enter a valid email and password.',
      zodFieldErrors(parsed.error),
    );
  }

  const user = authenticateUser(parsed.data.email, parsed.data.password);
  if (!user) {
    return jsonError(401, 'UNAUTHORIZED', 'Invalid email or password.');
  }

  revokeSession(request);
  const session = createSession(user);
  const response = jsonOk<SessionInfo>({
    user: session.user,
    expiresAt: session.expiresAt,
  });
  setSessionCookie(response, session.sessionId, session.expiresAt);
  return response;
}
