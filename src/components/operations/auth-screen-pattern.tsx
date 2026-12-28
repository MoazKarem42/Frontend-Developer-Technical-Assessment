import * as React from 'react';
import { AlertCircle, Clock, Radio } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AuthCardLayoutProps {
  title?: string;
  subtitle?: string;
  headingAs?: 'h1' | 'h2';
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function AuthCardLayout({
  title = 'ServiceOps Console',
  subtitle = 'Sign in with your operations account to monitor requests and live providers.',
  headingAs = 'h2',
  children,
  footer,
  className,
}: AuthCardLayoutProps) {
  const Heading = headingAs;
  return (
    <div className={cn('w-full max-w-md rounded-xl border border-border-default bg-surface p-6 shadow-sm sm:p-7', className)}>
      <div className="mb-6 flex flex-col gap-2">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs"
        >
          <Radio className="h-5 w-5" />
        </span>
        <Heading className="text-page-title text-fg">{title}</Heading>
        <p className="text-body-sm text-fg-secondary">{subtitle}</p>
      </div>
      <div className="space-y-4">{children}</div>
      {footer && (
        <div className="mt-6 border-t border-border-subtle pt-4 text-caption text-fg-muted">
          {footer}
        </div>
      )}
    </div>
  );
}

export function SessionExpiredBanner({
  message = 'Your session has expired. Please sign in again to continue.',
  className,
}: {
  message?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-start gap-2.5 rounded-md border border-status-warning-border bg-status-warning-bg px-3.5 py-2.5 text-body-sm text-status-warning-fg',
        className,
      )}
    >
      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function AuthErrorAlert({
  message,
  className,
}: {
  message: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-2.5 rounded-md border border-status-error-border bg-status-error-bg px-3.5 py-2.5 text-body-sm text-status-error-fg',
        className,
      )}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-error" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
