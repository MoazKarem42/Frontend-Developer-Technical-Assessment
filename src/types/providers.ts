import type { Coordinates } from './requests';

export type ProviderStatus = 'AVAILABLE' | 'EN_ROUTE' | 'BUSY' | 'OFFLINE';

export interface Provider {
  id: string;
  name: string;
  status: ProviderStatus;
  location: Coordinates;
  activeRequestId: string | null;
  lastLocationAt: string;
  sequence: number;
}

export interface ProvidersResponse {
  items: Provider[];
  staleThresholdMs: number;
  serverTime: string;
}
