import type { Provider } from '@/types';

export function isLocationStale(
  lastLocationAt: string,
  staleThresholdMs: number,
  nowMs: number = Date.now(),
): boolean {
  const updatedMs = Date.parse(lastLocationAt);
  if (Number.isNaN(updatedMs)) {
    return true;
  }
  return nowMs - updatedMs > staleThresholdMs;
}

export function getStaleProviderIds(
  providers: Provider[],
  staleThresholdMs: number,
  nowMs: number = Date.now(),
): Set<string> {
  const staleIds = new Set<string>();
  for (const provider of providers) {
    if (isLocationStale(provider.lastLocationAt, staleThresholdMs, nowMs)) {
      staleIds.add(provider.id);
    }
  }
  return staleIds;
}
