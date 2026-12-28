import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/server/config';

function hasValidCookieShape(value: string | undefined): boolean {
  if (!value) {
    return false;
  }
  const dotIndex = value.indexOf('.');
  return dotIndex > 0 && dotIndex === value.lastIndexOf('.') && dotIndex < value.length - 1;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  // Edge runtime cannot access Node crypto or globalThis.__opsStore; perform a lightweight
  // shape check here and enforce full HMAC + registry verification in Node APIs and AuthGuard.
  if (!hasValidCookieShape(sessionCookie)) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/dashboard/:path*'],
};
