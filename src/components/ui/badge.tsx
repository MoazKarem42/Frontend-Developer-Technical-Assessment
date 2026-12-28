import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-caption font-medium leading-4 transition-colors',
  {
    variants: {
      variant: {
        neutral: 'border-border-default bg-surface-subtle text-fg-secondary',
        primary: 'border-primary/30 bg-primary-subtle text-primary-subtle-fg',
        success: 'border-status-success-border bg-status-success-bg text-status-success-fg',
        warning: 'border-status-warning-border bg-status-warning-bg text-status-warning-fg',
        error: 'border-status-error-border bg-status-error-bg text-status-error-fg',
        info: 'border-status-info-border bg-status-info-bg text-status-info-fg',
        pending: 'border-status-pending-border bg-status-pending-bg text-status-pending-fg',
        accepted: 'border-status-accepted-border bg-status-accepted-bg text-status-accepted-fg',
        completed: 'border-status-completed-border bg-status-completed-bg text-status-completed-fg',
        cancelled: 'border-status-cancelled-border bg-status-cancelled-bg text-status-cancelled-fg',
        available: 'border-status-available-border bg-status-available-bg text-status-available-fg',
        'en-route': 'border-status-en-route-border bg-status-en-route-bg text-status-en-route-fg',
        busy: 'border-status-busy-border bg-status-busy-bg text-status-busy-fg',
        offline: 'border-status-offline-border bg-status-offline-bg text-status-offline-fg',
        stale: 'border-status-stale-border bg-status-stale-bg text-status-stale-fg',
      },
      size: {
        sm: 'px-1.5 py-0 text-[11px] leading-4',
        md: 'px-2 py-0.5 text-caption leading-4',
      },
    },
    defaultVariants: {
      variant: 'neutral',
      size: 'md',
    },
  },
);

const dotColorMap: Record<NonNullable<VariantProps<typeof badgeVariants>['variant']>, string> = {
  neutral: 'bg-fg-muted',
  primary: 'bg-primary',
  success: 'bg-status-success',
  warning: 'bg-status-warning',
  error: 'bg-status-error',
  info: 'bg-status-info',
  pending: 'bg-status-pending',
  accepted: 'bg-status-accepted',
  completed: 'bg-status-completed',
  cancelled: 'bg-status-cancelled',
  available: 'bg-status-available',
  'en-route': 'bg-status-en-route',
  busy: 'bg-status-busy',
  offline: 'bg-status-offline',
  stale: 'bg-status-stale',
};

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
  icon?: React.ReactNode;
}

export function Badge({
  className,
  variant = 'neutral',
  size,
  dot,
  icon,
  children,
  ...props
}: BadgeProps) {
  const resolvedVariant = variant ?? 'neutral';

  return (
    <span className={cn(badgeVariants({ variant: resolvedVariant, size }), className)} {...props}>
      {dot && !icon && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full shrink-0', dotColorMap[resolvedVariant])}
          aria-hidden="true"
        />
      )}
      {icon && <span className="inline-flex shrink-0" aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

export { badgeVariants };
