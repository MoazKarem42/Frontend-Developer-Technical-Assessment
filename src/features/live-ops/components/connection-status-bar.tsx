'use client';

import { RefreshCw, WifiOff } from 'lucide-react';
import type { ConnectionStatus } from '@/types';
import { cn } from '@/lib/utils';
import { formatTimeOnly } from '@/lib/format';
import { Button } from '@/components/ui';
import { ConnectionStatusBadge } from '@/components/operations';

export interface ConnectionStatusBarProps {
  status: ConnectionStatus;
  lastSyncedAt: string | null;
  appliedCount: number;
  droppedDuplicateCount: number;
  droppedOutdatedCount: number;
  onDisconnect: () => void;
  onReconnect: () => void;
  className?: string;
}

export function ConnectionStatusBar({
  status,
  lastSyncedAt,
  appliedCount,
  droppedDuplicateCount,
  droppedOutdatedCount,
  onDisconnect,
  onReconnect,
  className,
}: ConnectionStatusBarProps) {
  const isDisconnected = status === 'disconnected';
  const isReconnecting = status === 'reconnecting';
  const droppedTotal = droppedDuplicateCount + droppedOutdatedCount;

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-default bg-surface px-4 py-2.5 shadow-xs',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <ConnectionStatusBadge status={status} />
        <span className="text-caption text-fg-muted tabular-nums">
          Last sync:{' '}
          <span className="font-mono text-fg-secondary">
            {lastSyncedAt ? formatTimeOnly(lastSyncedAt) : '—'}
          </span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div
          aria-label="Live stream telemetry"
          className="flex flex-wrap items-center gap-2 text-caption text-fg-muted tabular-nums"
        >
          <span className="rounded-sm bg-surface-subtle px-2 py-0.5 font-medium text-fg-secondary">
            Applied: {appliedCount}
          </span>
          <span
            title={`Duplicates: ${droppedDuplicateCount}, Outdated: ${droppedOutdatedCount}`}
            className={cn(
              'rounded-sm bg-surface-subtle px-2 py-0.5 font-medium',
              droppedTotal > 0 ? 'text-status-warning-fg' : 'text-fg-secondary',
            )}
          >
            Dropped: {droppedTotal}
          </span>
        </div>

        {isDisconnected ? (
          <Button
            variant="outline"
            size="sm"
            onClick={onReconnect}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Reconnect
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={onDisconnect}
            loading={isReconnecting}
            loadingText="Syncing..."
            leftIcon={!isReconnecting ? <WifiOff className="h-3.5 w-3.5" /> : undefined}
          >
            Disconnect
          </Button>
        )}
      </div>
    </div>
  );
}
