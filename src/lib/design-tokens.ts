import type { ConnectionStatus, ProviderStatus, RequestStatus, UserRole } from '@/types';

export const ICON_SIZES = {
  xs: 'h-3 w-3',
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
  xl: 'h-6 w-6',
} as const;

export const LAYOUT_TOKENS = {
  sidebarWidthPx: 240,
  headerHeightPx: 56,
  contentMaxWidthPx: 1440,
} as const;

export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const;

export type SemanticBadgeVariant =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'pending'
  | 'accepted'
  | 'completed'
  | 'cancelled'
  | 'available'
  | 'en-route'
  | 'busy'
  | 'offline'
  | 'stale';

export interface StatusMeta {
  label: string;
  shortLabel: string;
  variant: SemanticBadgeVariant;
  description: string;
}

export const REQUEST_STATUS_META: Record<RequestStatus, StatusMeta> = {
  PENDING: {
    label: 'Pending',
    shortLabel: 'Pending',
    variant: 'pending',
    description: 'Awaiting provider dispatch or admin cancellation.',
  },
  ACCEPTED: {
    label: 'Accepted',
    shortLabel: 'Accepted',
    variant: 'accepted',
    description: 'Assigned provider accepted and is handling the request.',
  },
  COMPLETED: {
    label: 'Completed',
    shortLabel: 'Completed',
    variant: 'completed',
    description: 'Service request fulfilled and closed.',
  },
  CANCELLED: {
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    variant: 'cancelled',
    description: 'Request cancelled by Operations Admin.',
  },
};

export const PROVIDER_STATUS_META: Record<ProviderStatus, StatusMeta> = {
  AVAILABLE: {
    label: 'Available',
    shortLabel: 'Available',
    variant: 'available',
    description: 'Ready for assignment.',
  },
  EN_ROUTE: {
    label: 'En Route',
    shortLabel: 'En Route',
    variant: 'en-route',
    description: 'Heading toward pickup or destination.',
  },
  BUSY: {
    label: 'Busy',
    shortLabel: 'Busy',
    variant: 'busy',
    description: 'Currently serving an active request.',
  },
  OFFLINE: {
    label: 'Offline',
    shortLabel: 'Offline',
    variant: 'offline',
    description: 'Not accepting dispatches.',
  },
};

export const CONNECTION_STATUS_META: Record<ConnectionStatus, StatusMeta> = {
  connected: {
    label: 'Live Connected',
    shortLabel: 'Live',
    variant: 'success',
    description: 'Receiving real-time updates.',
  },
  reconnecting: {
    label: 'Reconnecting',
    shortLabel: 'Syncing',
    variant: 'warning',
    description: 'Restoring stream and resynchronizing state.',
  },
  disconnected: {
    label: 'Disconnected',
    shortLabel: 'Offline',
    variant: 'error',
    description: 'Live updates paused. Displayed data may be outdated.',
  },
};

export const ROLE_META: Record<UserRole, { label: string; shortLabel: string; variant: SemanticBadgeVariant }> = {
  ADMIN: {
    label: 'Operations Admin',
    shortLabel: 'Admin',
    variant: 'primary',
  },
  VIEWER: {
    label: 'Read-only Viewer',
    shortLabel: 'Viewer',
    variant: 'neutral',
  },
};
