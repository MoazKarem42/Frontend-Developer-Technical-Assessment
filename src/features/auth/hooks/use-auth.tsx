'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUser, SessionInfo } from '@/types';
import { ApiError, registerSessionExpiredHandler } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';
import type { LoginInput } from '@/lib/validation';
import { fetchMe, loginRequest, logoutRequest } from '../api';

export interface AuthContextValue {
  user: AuthUser | null;
  expiresAt: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isAuthRedirecting?: boolean;
  refetchAuth: () => Promise<void>;
  setSession: (session: SessionInfo) => void;
  clearSession: () => void;
  beginAuthRedirect?: () => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const expiredRedirectingRef = React.useRef(false);
  const [isAuthRedirecting, setIsAuthRedirecting] = React.useState(false);

  const meQuery = useQuery<SessionInfo | null>({
    queryKey: queryKeys.authMe,
    queryFn: async () => {
      try {
        return await fetchMe();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return null;
        }
        throw error;
      }
    },
    retry: false,
    staleTime: 30_000,
  });

  const setSession = React.useCallback(
    (session: SessionInfo) => {
      expiredRedirectingRef.current = false;
      setIsAuthRedirecting(false);
      queryClient.setQueryData<SessionInfo | null>(queryKeys.authMe, session);
    },
    [queryClient],
  );

  const beginAuthRedirect = React.useCallback(() => {
    setIsAuthRedirecting(true);
  }, []);

  const clearSession = React.useCallback(() => {
    void queryClient.cancelQueries();
    queryClient.setQueryData<SessionInfo | null>(queryKeys.authMe, null);
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== 'auth',
    });
  }, [queryClient]);

  const refetchMe = meQuery.refetch;
  const refetchAuth = React.useCallback(async () => {
    await refetchMe();
  }, [refetchMe]);

  React.useEffect(() => {
    return registerSessionExpiredHandler(() => {
      if (expiredRedirectingRef.current) {
        return;
      }
      expiredRedirectingRef.current = true;
      setIsAuthRedirecting(true);
      clearSession();
      router.replace('/login?reason=session_expired');
    });
  }, [clearSession, router]);

  const session = meQuery.data ?? null;
  const user = session?.user ?? null;

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      expiresAt: session?.expiresAt ?? null,
      isLoading: meQuery.isLoading,
      isAuthenticated: user !== null,
      isAdmin: user?.role === 'ADMIN',
      isAuthRedirecting,
      refetchAuth,
      setSession,
      clearSession,
      beginAuthRedirect,
    }),
    [
      user,
      session?.expiresAt,
      meQuery.isLoading,
      isAuthRedirecting,
      refetchAuth,
      setSession,
      clearSession,
      beginAuthRedirect,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}

export function useLogin() {
  const { setSession } = useAuth();

  return useMutation<SessionInfo, ApiError, LoginInput>({
    mutationFn: loginRequest,
    onSuccess: (session) => {
      setSession(session);
    },
  });
}

export function useLogout() {
  const { clearSession, beginAuthRedirect } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation<{ ok: true }, ApiError, void>({
    mutationFn: logoutRequest,
    onMutate: () => {
      beginAuthRedirect?.();
      void queryClient.cancelQueries();
    },
    onSettled: () => {
      beginAuthRedirect?.();
      clearSession();
      router.replace('/login');
    },
  });
}
