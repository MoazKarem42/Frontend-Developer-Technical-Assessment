'use client';

import * as React from 'react';
import { MapPinOff } from 'lucide-react';
import type { ConnectionStatus, Provider, ServiceRequest } from '@/types';
import { useAuth } from '@/features/auth';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Skeleton,
} from '@/components/ui';
import { MapCoordinateCanvas, ProviderLocationCard } from '@/components/operations';
import { useProviders } from '../hooks/use-providers';
import { useLiveSync } from '../hooks/use-live-sync';
import { getStaleProviderIds } from '../utils/staleness';
import { ConnectionStatusBar } from './connection-status-bar';

const CLOCK_TICK_MS = 5_000;
const DEFAULT_STALE_THRESHOLD_MS = 20_000;

export interface LiveOpsPanelProps {
  selectedRequest?: ServiceRequest | null;
  onConnectionStatusChange?: (status: ConnectionStatus) => void;
}

export function LiveOpsPanel({
  selectedRequest = null,
  onConnectionStatusChange,
}: LiveOpsPanelProps) {
  const { isAuthenticated } = useAuth();
  const { data, isLoading, isError, error, refetch, isFetching } = useProviders({
    enabled: isAuthenticated,
  });
  const liveSync = useLiveSync({
    activeRequestId: selectedRequest?.id ?? null,
    enabled: isAuthenticated,
  });

  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());
  const [selectedProviderId, setSelectedProviderId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  React.useEffect(() => {
    onConnectionStatusChange?.(liveSync.status);
  }, [liveSync.status, onConnectionStatusChange]);

  const providers = React.useMemo(() => data?.items ?? [], [data?.items]);
  const staleThresholdMs = data?.staleThresholdMs ?? DEFAULT_STALE_THRESHOLD_MS;
  const nowDate = React.useMemo(() => new Date(nowMs), [nowMs]);

  const staleProviderIds = React.useMemo(
    () => getStaleProviderIds(providers, staleThresholdMs, nowMs),
    [providers, staleThresholdMs, nowMs],
  );

  const routeOverlay = React.useMemo(
    () =>
      selectedRequest
        ? {
            requestId: selectedRequest.id,
            pickup: selectedRequest.pickup,
            destination: selectedRequest.destination,
          }
        : null,
    [selectedRequest],
  );

  const handleSelectProvider = React.useCallback((provider: Provider) => {
    setSelectedProviderId((prev) => (prev === provider.id ? null : provider.id));
  }, []);

  const handleReconnect = React.useCallback(() => {
    void liveSync.reconnect();
  }, [liveSync]);

  return (
    <section aria-label="Live operations" className="space-y-4">
      <ConnectionStatusBar
        status={liveSync.status}
        lastSyncedAt={liveSync.lastSyncedAt}
        appliedCount={liveSync.appliedCount}
        droppedDuplicateCount={liveSync.droppedDuplicateCount}
        droppedOutdatedCount={liveSync.droppedOutdatedCount}
        onDisconnect={liveSync.disconnect}
        onReconnect={handleReconnect}
      />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Skeleton className="h-[380px] w-full rounded-lg" />
          </div>
          <div className="lg:col-span-4">
            <Card>
              <CardHeader density="compact">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-44" />
              </CardHeader>
              <CardContent density="compact" className="space-y-2.5">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-20 w-full rounded-md" />
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : isError ? (
        <ErrorState
          title="Unable to load provider locations"
          message={
            error instanceof Error
              ? error.message
              : 'An unexpected error occurred while fetching live provider data.'
          }
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <MapCoordinateCanvas
              providers={providers}
              staleProviderIds={staleProviderIds}
              selectedProviderId={selectedProviderId}
              onSelectProvider={handleSelectProvider}
              routeOverlay={routeOverlay}
              disconnected={liveSync.status === 'disconnected'}
              now={nowDate}
            />
          </div>

          <div className="lg:col-span-4">
            <Card className="flex h-full flex-col">
              <CardHeader density="compact">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Provider Roster</CardTitle>
                  <div className="flex items-center gap-1.5">
                    {staleProviderIds.size > 0 && (
                      <Badge variant="stale" size="sm">
                        {staleProviderIds.size} stale
                      </Badge>
                    )}
                    <Badge variant="neutral" size="sm">
                      {providers.length}
                    </Badge>
                  </div>
                </div>
                <CardDescription>
                  Click a provider to highlight coordinates on the map.
                </CardDescription>
              </CardHeader>

              <CardContent
                density="compact"
                className="flex-1 overflow-y-auto max-h-[360px] space-y-2"
              >
                {providers.length === 0 ? (
                  <EmptyState
                    compact
                    icon={<MapPinOff className="h-5 w-5" />}
                    title="No active providers"
                    description="Providers will appear once telemetry starts reporting."
                  />
                ) : (
                  providers.map((provider) => (
                    <ProviderLocationCard
                      key={provider.id}
                      provider={provider}
                      stale={staleProviderIds.has(provider.id)}
                      selected={selectedProviderId === provider.id}
                      now={nowDate}
                      onSelect={handleSelectProvider}
                    />
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </section>
  );
}
