import { createHmac, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import type { ApiErrorResponse, AuthUser, UserRole } from '@/types';
import {
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_SECURE,
  SESSION_SECRET,
  SESSION_TTL_SECONDS,
} from './config';
import { jsonError } from './http';
import type { SeededUser } from './seed-data';
import { getStore } from './store';

export interface AuthenticatedSession {
  sessionId: string;
  user: AuthUser;
  expiresAt: string;
}

export type SessionCheckResult =
  | { ok: true; session: AuthenticatedSession }
  | { ok: false; code: 'UNAUTHORIZED' | 'SESSION_EXPIRED'; message: string };

const SIGNATURE_BYTE_LENGTH = 32;
const HEX_PATTERN = /^[0-9a-f]+$/i;
const DUMMY_SALT = 'serviceops-dummy-salt-timing-guard';
const DUMMY_HASH = scryptSync('serviceops-dummy-password', DUMMY_SALT, 64).toString('hex');

function toPublicUser(user: SeededUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!expectedHash || !HEX_PATTERN.test(expectedHash) || expectedHash.length % 2 !== 0) {
    return false;
  }

  const expectedBuffer = Buffer.from(expectedHash, 'hex');
  const derivedBuffer = scryptSync(password, salt, expectedBuffer.length);

  if (derivedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(derivedBuffer, expectedBuffer);
}

export function authenticateUser(email: string, password: string): AuthUser | null {
  const normalizedEmail = email.trim().toLowerCase();
  const user = getStore().users.find(
    (candidate) => candidate.email.toLowerCase() === normalizedEmail,
  );

  if (!user) {
    verifyPassword(password, DUMMY_SALT, DUMMY_HASH);
    return null;
  }

  if (!verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    return null;
  }

  return toPublicUser(user);
}

export function createSession(user: AuthUser): AuthenticatedSession {
  const sessionId = randomUUID();
  const createdAtMs = Date.now();
  const expiresAtMs = createdAtMs + SESSION_TTL_SECONDS * 1000;

  getStore().sessions.set(sessionId, {
    sessionId,
    userId: user.id,
    role: user.role,
    createdAtMs,
    expiresAtMs,
    revoked: false,
  });

  return {
    sessionId,
    user,
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

export function signSessionId(sessionId: string): string {
  const signature = createHmac('sha256', SESSION_SECRET).update(sessionId).digest('hex');
  return `${sessionId}.${signature}`;
}

export function verifySignedCookie(cookieValue: string): string | null {
  const separatorIndex = cookieValue.indexOf('.');
  if (separatorIndex <= 0 || separatorIndex !== cookieValue.lastIndexOf('.')) {
    return null;
  }

  const sessionId = cookieValue.slice(0, separatorIndex);
  const providedSigHex = cookieValue.slice(separatorIndex + 1);

  if (
    !sessionId ||
    providedSigHex.length !== SIGNATURE_BYTE_LENGTH * 2 ||
    !HEX_PATTERN.test(providedSigHex)
  ) {
    return null;
  }

  const expectedSigBuffer = createHmac('sha256', SESSION_SECRET).update(sessionId).digest();
  const providedSigBuffer = Buffer.from(providedSigHex, 'hex');

  if (expectedSigBuffer.length !== providedSigBuffer.length) {
    return null;
  }

  return timingSafeEqual(expectedSigBuffer, providedSigBuffer) ? sessionId : null;
}

export function setSessionCookie(
  response: NextResponse,
  sessionId: string,
  expiresAt: string,
): void {
  response.cookies.set(SESSION_COOKIE_NAME, signSessionId(sessionId), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: SESSION_COOKIE_SECURE,
    expires: new Date(expiresAt),
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: SESSION_COOKIE_SECURE,
    maxAge: 0,
    expires: new Date(0),
  });
}

function parseCookieHeader(header: string | null, name: string): string | null {
  if (!header) {
    return null;
  }

  const pairs = header.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = pair.slice(0, eqIndex).trim();
    if (key !== name) {
      continue;
    }
    const rawValue = pair.slice(eqIndex + 1).trim();
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }

  return null;
}

function readSessionCookie(request: Request | NextRequest): string | null {
  if ('cookies' in request && request.cookies) {
    const value = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (value) {
      return value;
    }
  }

  return parseCookieHeader(request.headers.get('cookie'), SESSION_COOKIE_NAME);
}

export function getSessionFromRequest(request: Request | NextRequest): SessionCheckResult {
  const rawCookie = readSessionCookie(request);
  if (!rawCookie) {
    return {
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Authentication required.',
    };
  }

  const sessionId = verifySignedCookie(rawCookie);
  if (!sessionId) {
    return {
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Invalid or tampered session token.',
    };
  }

  const store = getStore();
  const storedSession = store.sessions.get(sessionId);
  if (!storedSession || storedSession.revoked) {
    return {
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Session not found or revoked.',
    };
  }

  if (Date.now() >= storedSession.expiresAtMs) {
    return {
      ok: false,
      code: 'SESSION_EXPIRED',
      message: 'Your session has expired. Please sign in again.',
    };
  }

  const user = store.users.find((candidate) => candidate.id === storedSession.userId);
  if (!user) {
    return {
      ok: false,
      code: 'UNAUTHORIZED',
      message: 'Session user could not be resolved.',
    };
  }

  return {
    ok: true,
    session: {
      sessionId: storedSession.sessionId,
      user: toPublicUser(user),
      expiresAt: new Date(storedSession.expiresAtMs).toISOString(),
    },
  };
}

export function requireSession(
  request: Request | NextRequest,
):
  | { ok: true; session: AuthenticatedSession }
  | { ok: false; response: NextResponse<ApiErrorResponse> } {
  const result = getSessionFromRequest(request);
  if (!result.ok) {
    return {
      ok: false,
      response: jsonError(401, result.code, result.message),
    };
  }

  return result;
}

export function requireRole(
  request: Request | NextRequest,
  role: UserRole,
):
  | { ok: true; session: AuthenticatedSession }
  | { ok: false; response: NextResponse<ApiErrorResponse> } {
  const auth = requireSession(request);
  if (!auth.ok) {
    return auth;
  }

  if (auth.session.user.role !== role) {
    return {
      ok: false,
      response: jsonError(
        403,
        'FORBIDDEN',
        'You do not have permission to perform this action.',
      ),
    };
  }

  return auth;
}

export function revokeSession(request: Request | NextRequest): void {
  const rawCookie = readSessionCookie(request);
  if (!rawCookie) {
    return;
  }

  const sessionId = verifySignedCookie(rawCookie);
  if (!sessionId) {
    return;
  }

  const storedSession = getStore().sessions.get(sessionId);
  if (storedSession) {
    storedSession.revoked = true;
  }
}

export function getActiveSessionStatus(sessionId: string): {
  active: boolean;
  expiresAtMs: number | null;
} {
  const storedSession = getStore().sessions.get(sessionId);
  if (!storedSession || storedSession.revoked) {
    return { active: false, expiresAtMs: null };
  }
  if (Date.now() >= storedSession.expiresAtMs) {
    return { active: false, expiresAtMs: storedSession.expiresAtMs };
  }
  return { active: true, expiresAtMs: storedSession.expiresAtMs };
}

export function expireSessionForTest(sessionId: string): boolean {
  const storedSession = getStore().sessions.get(sessionId);
  if (!storedSession) {
    return false;
  }

  storedSession.expiresAtMs = Date.now() - 1000;
  return true;
}
