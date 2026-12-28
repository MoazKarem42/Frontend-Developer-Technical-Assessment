'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import {
  AuthCardLayout,
  AuthErrorAlert,
  SessionExpiredBanner,
} from '@/components/operations';
import { Button, FormField, Input } from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import { loginSchema, type LoginInput } from '@/lib/validation';
import { useLogin } from '../hooks/use-auth';

const DEMO_ACCOUNTS = {
  admin: {
    label: 'Operations Admin',
    email: 'admin@serviceops.local',
    password: 'AdminOps!2026',
  },
  viewer: {
    label: 'Read-only Viewer',
    email: 'viewer@serviceops.local',
    password: 'ViewerOps!2026',
  },
} as const;

const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

export function resolveNextPath(raw: string | null): string {
  if (!raw || CONTROL_CHAR_PATTERN.test(raw)) {
    return '/';
  }

  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return '/';
  }

  if (
    CONTROL_CHAR_PATTERN.test(decoded) ||
    !decoded.startsWith('/') ||
    decoded.startsWith('//') ||
    decoded.startsWith('/\\')
  ) {
    return '/';
  }

  try {
    const parsedDecoded = new URL(decoded, 'https://app.invalid');
    const parsedRaw = new URL(raw, 'https://app.invalid');
    if (
      parsedDecoded.origin !== 'https://app.invalid' ||
      parsedDecoded.pathname.startsWith('//') ||
      parsedDecoded.pathname.startsWith('/login') ||
      parsedRaw.origin !== 'https://app.invalid' ||
      parsedRaw.pathname.startsWith('//') ||
      parsedRaw.pathname.startsWith('/login')
    ) {
      return '/';
    }
    return `${parsedRaw.pathname}${parsedRaw.search}${parsedRaw.hash}`;
  } catch {
    return '/';
  }
}

export interface LoginFormProps {
  className?: string;
}

export function LoginForm({ className }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loginMutation = useLogin();
  const submittingRef = React.useRef(false);
  const [showPassword, setShowPassword] = React.useState(false);

  const isSessionExpired = searchParams.get('reason') === 'session_expired';
  const nextPath = resolveNextPath(searchParams.get('next'));

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const handleQuickFill = (role: keyof typeof DEMO_ACCOUNTS) => {
    const account = DEMO_ACCOUNTS[role];
    loginMutation.reset();
    setValue('email', account.email, { shouldValidate: true, shouldDirty: true });
    setValue('password', account.password, { shouldValidate: true, shouldDirty: true });
  };

  const onSubmit = async (values: LoginInput) => {
    if (submittingRef.current || loginMutation.isPending) {
      return;
    }
    submittingRef.current = true;
    try {
      await loginMutation.mutateAsync(values);
      router.replace(nextPath);
    } catch {
      // Handled declaratively via loginMutation.error
    } finally {
      submittingRef.current = false;
    }
  };

  const errorMessage = loginMutation.error
    ? loginMutation.error instanceof ApiError
      ? loginMutation.error.message
      : 'Unable to sign in right now. Please try again.'
    : null;

  return (
    <AuthCardLayout
      headingAs="h1"
      className={className}
      footer={
        <div className="space-y-3">
          <p className="text-label text-fg-secondary">
            Synthetic assessment test accounts
          </p>
          <div className="space-y-2 rounded-md border border-border-subtle bg-surface-subtle p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-caption font-semibold text-fg">
                  {DEMO_ACCOUNTS.admin.label}
                </p>
                <p className="truncate font-mono text-caption text-fg-muted">
                  {DEMO_ACCOUNTS.admin.email} / {DEMO_ACCOUNTS.admin.password}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => handleQuickFill('admin')}
                disabled={loginMutation.isPending}
              >
                Fill Admin
              </Button>
            </div>
            <div className="border-t border-border-subtle pt-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-caption font-semibold text-fg">
                    {DEMO_ACCOUNTS.viewer.label}
                  </p>
                  <p className="truncate font-mono text-caption text-fg-muted">
                    {DEMO_ACCOUNTS.viewer.email} / {DEMO_ACCOUNTS.viewer.password}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<User className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => handleQuickFill('viewer')}
                  disabled={loginMutation.isPending}
                >
                  Fill Viewer
                </Button>
              </div>
            </div>
          </div>
          <p className="text-caption text-fg-muted">
            Demo credentials are for local evaluation only. Production deployments must use
            managed identity and server-issued credentials.
          </p>
        </div>
      }
    >
      {isSessionExpired && <SessionExpiredBanner />}
      {errorMessage && <AuthErrorAlert message={errorMessage} />}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          id="login-email"
          label="Email address"
          required
          error={errors.email?.message}
        >
          <Input
            type="email"
            autoComplete="email"
            placeholder="name@serviceops.local"
            leftIcon={<Mail className="h-4 w-4" />}
            error={Boolean(errors.email)}
            disabled={loginMutation.isPending}
            {...register('email')}
          />
        </FormField>

        <FormField
          id="login-password"
          label="Password"
          required
          error={errors.password?.message}
        >
          <Input
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            leftIcon={<Lock className="h-4 w-4" />}
            error={Boolean(errors.password)}
            disabled={loginMutation.isPending}
            rightElement={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4 text-fg-muted" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4 text-fg-muted" aria-hidden="true" />
                )}
              </Button>
            }
            {...register('password')}
          />
        </FormField>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          loading={loginMutation.isPending}
          loadingText="Signing in..."
        >
          Sign in
        </Button>
      </form>
    </AuthCardLayout>
  );
}
