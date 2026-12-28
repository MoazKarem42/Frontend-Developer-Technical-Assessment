'use client';

import * as React from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  Navigation,
  RefreshCw,
  Shield,
  Truck,
  UserCheck,
  Wifi,
  WifiOff,
  Wrench,
  Eye,
} from 'lucide-react';
import type { ConnectionStatus, ProviderStatus, RequestStatus, UserRole } from '@/types';
import {
  CONNECTION_STATUS_META,
  PROVIDER_STATUS_META,
  REQUEST_STATUS_META,
  ROLE_META,
} from '@/lib/design-tokens';
import { formatRelativeTime } from '@/lib/format';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const requestIconMap: Record<RequestStatus, React.ReactNode> = {
  PENDING: <Clock className="h-3 w-3" />,
  ACCEPTED: <Truck className="h-3 w-3" />,
  COMPLETED: <CheckCircle2 className="h-3 w-3" />,
  CANCELLED: <Ban className="h-3 w-3" />,
};

export interface RequestStatusBadgeProps extends Omit<BadgeProps, 'variant' | 'icon' | 'children'> {
  status: RequestStatus;
}

export function RequestStatusBadge({ status, ...props }: RequestStatusBadgeProps) {
  const meta = REQUEST_STATUS_META[status];
  return (
    <Badge variant={meta.variant} icon={requestIconMap[status]} {...props}>
      {meta.label}
    </Badge>
  );
}

const providerIconMap: Record<ProviderStatus, React.ReactNode> = {
  AVAILABLE: <UserCheck className="h-3 w-3" />,
  EN_ROUTE: <Navigation className="h-3 w-3" />,
  BUSY: <Wrench className="h-3 w-3" />,
  OFFLINE: <WifiOff className="h-3 w-3" />,
};

export interface ProviderStatusBadgeProps extends Omit<BadgeProps, 'variant' | 'icon' | 'children'> {
  status: ProviderStatus;
}

export function ProviderStatusBadge({ status, ...props }: ProviderStatusBadgeProps) {
  const meta = PROVIDER_STATUS_META[status];
  return (
    <Badge variant={meta.variant} icon={providerIconMap[status]} {...props}>
      {meta.label}
    </Badge>
  );
}

const connectionIconMap: Record<ConnectionStatus, React.ReactNode> = {
  connected: <Wifi className="h-3 w-3" />,
  reconnecting: <RefreshCw className="h-3 w-3 animate-spin" />,
  disconnected: <WifiOff className="h-3 w-3" />,
};

export interface ConnectionStatusBadgeProps
  extends Omit<BadgeProps, 'variant' | 'icon' | 'children'> {
  status: ConnectionStatus;
  compact?: boolean;
}

export function ConnectionStatusBadge({
  status,
  compact = false,
  className,
  ...props
}: ConnectionStatusBadgeProps) {
  const meta = CONNECTION_STATUS_META[status];
  return (
    <Badge
      role="status"
      aria-live="polite"
      variant={meta.variant}
      icon={connectionIconMap[status]}
      title={meta.description}
      className={cn(className)}
      {...props}
    >
      {compact ? meta.shortLabel : meta.label}
    </Badge>
  );
}

export interface StaleLocationBadgeProps extends Omit<BadgeProps, 'variant' | 'icon' | 'children'> {
  lastLocationAt?: string;
  now?: Date;
}

export function StaleLocationBadge({
  lastLocationAt,
  now,
  ...props
}: StaleLocationBadgeProps) {
  const suffix = lastLocationAt ? ` · ${formatRelativeTime(lastLocationAt, now)}` : '';
  return (
    <Badge
      variant="stale"
      icon={<AlertCircle className="h-3 w-3" />}
      title="Provider location update exceeded the freshness threshold."
      {...props}
    >
      Stale{suffix}
    </Badge>
  );
}

export interface RoleBadgeProps extends Omit<BadgeProps, 'variant' | 'icon' | 'children'> {
  role: UserRole;
  compact?: boolean;
}

export function RoleBadge({ role, compact = false, ...props }: RoleBadgeProps) {
  const meta = ROLE_META[role];
  const icon = role === 'ADMIN' ? <Shield className="h-3 w-3" /> : <Eye className="h-3 w-3" />;
  return (
    <Badge variant={meta.variant} icon={icon} {...props}>
      {compact ? meta.shortLabel : meta.label}
    </Badge>
  );
}
