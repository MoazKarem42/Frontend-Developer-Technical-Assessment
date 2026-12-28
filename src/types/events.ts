import type { ProviderStatus } from './providers';
import type { Coordinates, RequestStatus } from './requests';

export type ConnectionStatus = 'connected' | 'reconnecting' | 'disconnected';

export interface ProviderLocationEvent {
  eventId: string;
  entityType: 'provider';
  entityId: string;
  sequence: number;
  timestamp: string;
  payload: {
    status: ProviderStatus;
    location: Coordinates;
    activeRequestId: string | null;
    lastLocationAt?: string;
  };
}

export interface RequestStatusEvent {
  eventId: string;
  entityType: 'request';
  entityId: string;
  sequence: number;
  timestamp: string;
  payload: {
    status: RequestStatus;
    assignedProviderId: string | null;
    assignedProviderName: string | null;
    cancellationReason?: string;
    cancelledBy?: string;
  };
}

export type LiveEvent = ProviderLocationEvent | RequestStatusEvent;
