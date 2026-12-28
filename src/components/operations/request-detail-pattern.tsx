import * as React from 'react';
import { ArrowRight, Ban, Lock, MapPin, Navigation } from 'lucide-react';
import type { ServiceRequest } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { DateTimeDisplay } from '@/components/ui/date-time';
import { CoordinatePair } from '@/components/ui/numeric';
import { RequestStatusBadge } from './status-indicators';

export function RequestDetailHeader({ request }: { request: ServiceRequest }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border-subtle pb-4 pr-8">
      <div className="min-w-0">
        <p className="font-mono text-caption font-medium text-fg-muted">{request.id}</p>
        <h2 className="mt-0.5 truncate text-section-title text-fg">{request.customerName}</h2>
      </div>
      <RequestStatusBadge status={request.status} />
    </div>
  );
}

function MetaItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md border border-border-subtle bg-surface-subtle/50 px-3 py-2.5">
      <dt className="text-caption font-medium text-fg-muted">{label}</dt>
      <dd className="mt-1 text-body-sm font-medium text-fg">{children}</dd>
    </div>
  );
}

export function RequestMetadataGrid({ request }: { request: ServiceRequest }) {
  return (
    <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      <MetaItem label="Assigned provider">
        {request.assignedProviderName ? (
          <span className="flex items-center gap-1.5">
            <span>{request.assignedProviderName}</span>
            {request.assignedProviderId && (
              <span className="font-mono text-caption text-fg-muted">
                ({request.assignedProviderId})
              </span>
            )}
          </span>
        ) : (
          <span className="text-fg-muted">Unassigned</span>
        )}
      </MetaItem>
      <MetaItem label="Current status">
        <RequestStatusBadge status={request.status} size="sm" />
      </MetaItem>
      <MetaItem label="Created at">
        <DateTimeDisplay value={request.createdAt} mode="full" className="text-body-sm text-fg" />
      </MetaItem>
      <MetaItem label="Last updated">
        <DateTimeDisplay value={request.updatedAt} mode="full" className="text-body-sm text-fg" />
      </MetaItem>
    </dl>
  );
}

export function CoordinateRouteSummary({ request }: { request: ServiceRequest }) {
  return (
    <div className="rounded-md border border-border-default bg-surface p-3.5">
      <h3 className="mb-3 text-label font-semibold text-fg">Pickup & Destination Coordinates</h3>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-caption font-medium text-fg-muted">
            <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Pickup</span>
          </p>
          <CoordinatePair coordinates={request.pickup} precision={5} />
        </div>
        <ArrowRight
          className="hidden h-4 w-4 shrink-0 text-fg-muted sm:block"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-caption font-medium text-fg-muted">
            <Navigation className="h-3.5 w-3.5 text-status-completed" aria-hidden="true" />
            <span>Destination</span>
          </p>
          <CoordinatePair coordinates={request.destination} precision={5} />
        </div>
      </div>
    </div>
  );
}

export function ReadOnlyPermissionNotice({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-md border border-border-default bg-surface-subtle px-3.5 py-2.5 text-caption text-fg-secondary',
        className,
      )}
    >
      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fg-muted" aria-hidden="true" />
      <p>
        <strong className="font-semibold text-fg">Read-only access.</strong> Only Operations Admin
        accounts can cancel pending requests.
      </p>
    </div>
  );
}

export interface AdminActionBarProps {
  canCancel: boolean;
  onCancelClick?: () => void;
  cancelling?: boolean;
  disabledReason?: string;
}

export function AdminActionBar({
  canCancel,
  onCancelClick,
  cancelling = false,
  disabledReason,
}: AdminActionBarProps) {
  return (
    <div className="flex flex-col gap-2 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-caption text-fg-muted">
        {canCancel
          ? 'Cancelling stops dispatch immediately after confirmation.'
          : (disabledReason ?? 'Only pending requests can be cancelled.')}
      </p>
      <Button
        variant="destructive"
        size="sm"
        disabled={!canCancel || !onCancelClick}
        loading={cancelling}
        loadingText="Cancelling..."
        leftIcon={<Ban className="h-3.5 w-3.5" />}
        onClick={onCancelClick}
        className="shrink-0"
      >
        Cancel request
      </Button>
    </div>
  );
}
