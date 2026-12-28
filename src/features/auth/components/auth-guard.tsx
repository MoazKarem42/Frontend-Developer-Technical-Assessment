'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Skeleton, Spinner } from '@/components/ui';
import { useAuth } from '../hooks/use-auth';

export interface AuthGuardProps {
  children: React.ReactNode;
}

function AuthLoadingView() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen w-full flex-col bg-canvas"
    >
      <div className="flex h-header items-center justify-between border-b border-border-subtle bg-surface px-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-7 w-7 rounded-md" />
          <Skeleton className="h-4 w-36" />
        </div>
        <Skeleton className="h-8 w-28 rounded-md" />
      </div>
      <div className="mx-auto flex w-full max-w-content flex-1 flex-col gap-6 p-6">
        <div className="flex items-center gap-2 text-body-sm text-fg-muted">
          <Spinner size="sm" label="Verifying session" />
          <span>Verifying session...</span>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
        </div>
        <Skeleton className="h-80 w-full rounded-lg" />
      </div>
    </div>
  );
}

export function AuthGuard({ children }: AuthGuardProps) {
  const { isLoading, isAuthenticated, isAuthRedirecting } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    if (isLoading || isAuthenticated || isAuthRedirecting) {
      return;
    }

    const search = typeof window !== 'undefined' ? window.location.search : '';
    const nextPath = pathname && pathname !== '/' ? `${pathname}${search}` : '/';
    const loginUrl =
      nextPath && nextPath !== '/'
        ? `/login?next=${encodeURIComponent(nextPath)}`
        : '/login';

    router.replace(loginUrl);
  }, [isLoading, isAuthenticated, isAuthRedirecting, pathname, router]);

  if (isLoading || !isAuthenticated) {
    return <AuthLoadingView />;
  }

  return <>{children}</>;
}
