'use client';

import type { Provider } from '@/types';
import { cn } from '@/lib/utils';
import { CoordinatePair } from '@/components/ui/numeric';
import { DateTimeDisplay } from '@/components/ui/date-time';
import { ProviderStatusBadge, StaleLocationBadge } from './status-indicators';

export interface ProviderLocationCardProps {
  provider: Provider;
  stale?: boolean;
  selected?: boolean;
  now?: Date;
  onSelect?: (provider: Provider) => void;
  className?: string;
}

export function ProviderLocationCard({
  provider,
  stale = false,
  selected = false,
  now,
  onSelect,
  className,
}: ProviderLocationCardProps) {
  const interactive = Boolean(onSelect);

  const inner = (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-body-sm font-semibold text-fg">{provider.name}</span>
            <span className="font-mono text-[11px] text-fg-muted">{provider.id}</span>
          </div>
          {provider.activeRequestId && (
            <p className="mt-0.5 text-caption text-fg-muted">
              Active: <span className="font-mono text-fg-secondary">{provider.activeRequestId}</span>
            </p>
          )}
        </div>
        <ProviderStatusBadge status={provider.status} size="sm" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <CoordinatePair coordinates={provider.location} showIcon />
        <div className="flex items-center gap-1.5">
          {stale ? (
            <StaleLocationBadge lastLocationAt={provider.lastLocationAt} now={now} size="sm" />
          ) : (
            <DateTimeDisplay
              value={provider.lastLocationAt}
              mode="relative"
              now={now}
              className="text-caption"
            />
          )}
        </div>
      </div>
    </div>
  );

  const baseClass = cn(
    'w-full rounded-md border px-3 py-2.5 text-left transition-colors',
    stale ? 'border-status-stale-border bg-status-stale-bg/35' : 'border-border-default bg-surface',
    selected && 'border-primary bg-primary-subtle/50 ring-1 ring-primary',
    interactive &&
      'cursor-pointer hover:border-border-strong hover:bg-surface-subtle/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
    className,
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={() => onSelect?.(provider)}
        aria-pressed={selected}
        className={baseClass}
      >
        {inner}
      </button>
    );
  }

  return <div className={baseClass}>{inner}</div>;
}
