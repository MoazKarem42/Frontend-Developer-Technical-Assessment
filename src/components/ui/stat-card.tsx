import * as React from 'react';
import { cn } from '@/lib/utils';
import { formatCount } from '@/lib/format';
import { StatCardSkeleton } from './skeleton';

export type StatCardTone = 'neutral' | 'pending' | 'accepted' | 'completed' | 'cancelled' | 'primary';

const toneStyles: Record<StatCardTone, { icon: string; bar: string; activeRing: string }> = {
  neutral: {
    icon: 'bg-surface-subtle text-fg-secondary border-border-default',
    bar: 'bg-border-strong',
    activeRing: 'border-border-strong ring-1 ring-border-strong',
  },
  primary: {
    icon: 'bg-primary-subtle text-primary-subtle-fg border-primary/20',
    bar: 'bg-primary',
    activeRing: 'border-primary ring-1 ring-primary',
  },
  pending: {
    icon: 'bg-status-pending-bg text-status-pending-fg border-status-pending-border',
    bar: 'bg-status-pending',
    activeRing: 'border-status-pending ring-1 ring-status-pending',
  },
  accepted: {
    icon: 'bg-status-accepted-bg text-status-accepted-fg border-status-accepted-border',
    bar: 'bg-status-accepted',
    activeRing: 'border-status-accepted ring-1 ring-status-accepted',
  },
  completed: {
    icon: 'bg-status-completed-bg text-status-completed-fg border-status-completed-border',
    bar: 'bg-status-completed',
    activeRing: 'border-status-completed ring-1 ring-status-completed',
  },
  cancelled: {
    icon: 'bg-status-cancelled-bg text-status-cancelled-fg border-status-cancelled-border',
    bar: 'bg-status-cancelled',
    activeRing: 'border-status-cancelled ring-1 ring-status-cancelled',
  },
};

export interface StatCardProps {
  label: string;
  value: number | string;
  subtitle?: string;
  icon?: React.ReactNode;
  tone?: StatCardTone;
  active?: boolean;
  loading?: boolean;
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  label,
  value,
  subtitle,
  icon,
  tone = 'neutral',
  active = false,
  loading = false,
  onClick,
  className,
}: StatCardProps) {
  if (loading) {
    return <StatCardSkeleton />;
  }

  const styles = toneStyles[tone];
  const displayValue = typeof value === 'number' ? formatCount(value) : value;
  const interactive = Boolean(onClick);

  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 top-0 h-0.5 rounded-t-lg transition-opacity',
          styles.bar,
          active ? 'opacity-100' : 'opacity-65',
        )}
      />
      <div className="flex items-start justify-between gap-2">
        <span className="text-label font-medium text-fg-secondary">{label}</span>
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border',
              styles.icon,
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2.5 text-metric text-fg tabular-nums">{displayValue}</div>
      {subtitle && <p className="mt-1 text-caption text-fg-muted">{subtitle}</p>}
    </>
  );

  const baseClass = cn(
    'relative overflow-hidden rounded-lg border border-border-default bg-surface p-4 text-left shadow-xs transition-all',
    active && styles.activeRing,
    interactive &&
      'cursor-pointer hover:border-border-strong hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
    className,
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={cn(baseClass, 'w-full')}
      >
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
}
