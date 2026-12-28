'use client';

import * as React from 'react';
import { Minus, Plus, RotateCcw, WifiOff } from 'lucide-react';
import type { Coordinates, Provider, ProviderStatus } from '@/types';
import { cn } from '@/lib/utils';
import { formatCoordinates, formatRelativeTime } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export interface MapBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export const DEFAULT_MAP_BOUNDS: MapBounds = {
  minLat: 37.72,
  maxLat: 37.81,
  minLng: -122.49,
  maxLng: -122.38,
};

export function projectCoordinates(
  coords: Coordinates,
  bounds: MapBounds = DEFAULT_MAP_BOUNDS,
): { x: number; y: number } {
  const clampedLng = Math.min(bounds.maxLng, Math.max(bounds.minLng, coords.lng));
  const clampedLat = Math.min(bounds.maxLat, Math.max(bounds.minLat, coords.lat));
  const lngSpan = bounds.maxLng - bounds.minLng;
  const latSpan = bounds.maxLat - bounds.minLat;
  const x = lngSpan === 0 ? 50 : ((clampedLng - bounds.minLng) / lngSpan) * 100;
  const y = latSpan === 0 ? 50 : (1 - (clampedLat - bounds.minLat) / latSpan) * 100;
  return { x, y };
}

const markerColorClasses: Record<ProviderStatus, { bg: string; ring: string; dot: string }> = {
  AVAILABLE: {
    bg: 'bg-status-available text-fg-inverse',
    ring: 'ring-status-available/30',
    dot: 'bg-status-available',
  },
  EN_ROUTE: {
    bg: 'bg-status-en-route text-fg-inverse',
    ring: 'ring-status-en-route/30',
    dot: 'bg-status-en-route',
  },
  BUSY: {
    bg: 'bg-status-busy text-fg-inverse',
    ring: 'ring-status-busy/30',
    dot: 'bg-status-busy',
  },
  OFFLINE: {
    bg: 'bg-status-offline text-fg-inverse',
    ring: 'ring-status-offline/30',
    dot: 'bg-status-offline',
  },
};

const statusLetter: Record<ProviderStatus, string> = {
  AVAILABLE: 'A',
  EN_ROUTE: 'E',
  BUSY: 'B',
  OFFLINE: 'O',
};

export interface ProviderMapMarkerProps {
  provider: Provider;
  xPercent: number;
  yPercent: number;
  selected?: boolean;
  stale?: boolean;
  now?: Date;
  onSelect?: (provider: Provider) => void;
}

export function ProviderMapMarker({
  provider,
  xPercent,
  yPercent,
  selected = false,
  stale = false,
  now,
  onSelect,
}: ProviderMapMarkerProps) {
  const palette = markerColorClasses[provider.status];
  const label = `${provider.name}, ${provider.status.replace('_', ' ')}${stale ? ', stale location' : ''}, ${formatCoordinates(provider.location)}`;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => onSelect?.(provider)}
          aria-label={label}
          aria-pressed={selected}
          style={{ left: `${xPercent}%`, top: `${yPercent}%` }}
          className={cn(
            'absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-300',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-map-bg',
            selected ? 'z-20 scale-110' : 'z-10 hover:scale-105',
          )}
        >
          {stale && (
            <span
              aria-hidden="true"
              className="absolute -inset-1.5 rounded-full border-2 border-dashed border-status-stale bg-status-stale/15"
            />
          )}
          <span
            className={cn(
              'relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-surface text-[11px] font-bold shadow-sm',
              palette.bg,
              selected && 'ring-4',
              selected && palette.ring,
            )}
          >
            {statusLetter[provider.status]}
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded-sm border border-border-default bg-surface/95 px-1.5 py-0.5 text-[10px] font-medium text-fg shadow-xs',
              !selected && 'hidden sm:inline-block',
            )}
          >
            {provider.id}
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent className="space-y-0.5">
        <p className="font-semibold">{provider.name}</p>
        <p className="opacity-85">
          {provider.status.replace('_', ' ')}
          {stale ? ' · Stale location' : ''}
        </p>
        <p className="font-mono text-[10px] opacity-80">{formatCoordinates(provider.location)}</p>
        <p className="text-[10px] opacity-75">
          Updated {formatRelativeTime(provider.lastLocationAt, now)}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

export interface RouteOverlay {
  requestId: string;
  pickup: Coordinates;
  destination: Coordinates;
}

export interface MapCoordinateCanvasProps {
  providers: Provider[];
  staleProviderIds?: Set<string>;
  selectedProviderId?: string | null;
  onSelectProvider?: (provider: Provider) => void;
  routeOverlay?: RouteOverlay | null;
  disconnected?: boolean;
  bounds?: MapBounds;
  now?: Date;
  emptyTitle?: string;
  className?: string;
}

const SYNTHETIC_ZONES = [
  { label: 'North Sector', x: 18, y: 16, w: 30, h: 24 },
  { label: 'Downtown Core', x: 54, y: 20, w: 32, h: 30 },
  { label: 'West District', x: 10, y: 52, w: 34, h: 28 },
  { label: 'South Hub', x: 52, y: 60, w: 34, h: 26 },
] as const;

export function MapCoordinateCanvas({
  providers,
  staleProviderIds,
  selectedProviderId,
  onSelectProvider,
  routeOverlay,
  disconnected = false,
  bounds = DEFAULT_MAP_BOUNDS,
  now,
  emptyTitle = 'No providers reporting coordinates',
  className,
}: MapCoordinateCanvasProps) {
  const gridPatternId = `ops-grid-${React.useId().replace(/:/g, '')}`;
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const dragRef = React.useRef<{ x: number; y: number; originX: number; originY: number } | null>(
    null,
  );

  const handleZoomIn = () => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))));
  const handleZoomOut = () => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))));
  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setPan({
      x: dragRef.current.originX + (event.clientX - dragRef.current.x),
      y: dragRef.current.originY + (event.clientY - dragRef.current.y),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const routePoints = routeOverlay
    ? {
        pickup: projectCoordinates(routeOverlay.pickup, bounds),
        destination: projectCoordinates(routeOverlay.destination, bounds),
      }
    : null;

  return (
    <div
      className={cn(
        'relative flex flex-col overflow-hidden rounded-lg border border-border-default bg-surface',
        className,
      )}
    >
      <div
        role="region"
        aria-label="Live provider coordinate map"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative h-[320px] w-full cursor-grab overflow-hidden bg-map-bg active:cursor-grabbing sm:h-[380px] touch-none"
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          className="relative h-full w-full transition-transform duration-150 ease-out"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <defs>
              <pattern id={gridPatternId} width="10" height="10" patternUnits="userSpaceOnUse">
                <path
                  d="M 10 0 L 0 0 0 10"
                  fill="none"
                  stroke="hsl(var(--map-grid))"
                  strokeWidth="0.35"
                />
              </pattern>
            </defs>
            <rect width="100" height="100" fill={`url(#${gridPatternId})`} />
            {SYNTHETIC_ZONES.map((zone) => (
              <g key={zone.label}>
                <rect
                  x={zone.x}
                  y={zone.y}
                  width={zone.w}
                  height={zone.h}
                  rx="2"
                  fill="hsl(var(--map-zone))"
                  stroke="hsl(var(--map-grid))"
                  strokeWidth="0.4"
                />
                <text
                  x={zone.x + 2}
                  y={zone.y + 4.5}
                  fill="hsl(var(--text-muted))"
                  fontSize="2.7"
                  fontWeight="600"
                >
                  {zone.label}
                </text>
              </g>
            ))}

            {routePoints && (
              <line
                x1={routePoints.pickup.x}
                y1={routePoints.pickup.y}
                x2={routePoints.destination.x}
                y2={routePoints.destination.y}
                stroke="hsl(var(--map-route))"
                strokeWidth="0.7"
                strokeDasharray="2 1.5"
              />
            )}
          </svg>

          {routePoints && (
            <>
              <div
                style={{ left: `${routePoints.pickup.x}%`, top: `${routePoints.pickup.y}%` }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-primary shadow-xs"
              >
                P
              </div>
              <div
                style={{
                  left: `${routePoints.destination.x}%`,
                  top: `${routePoints.destination.y}%`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-status-completed bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-status-completed-fg shadow-xs"
              >
                D
              </div>
            </>
          )}

          {providers.map((provider) => {
            const point = projectCoordinates(provider.location, bounds);
            return (
              <ProviderMapMarker
                key={provider.id}
                provider={provider}
                xPercent={point.x}
                yPercent={point.y}
                selected={selectedProviderId === provider.id}
                stale={Boolean(staleProviderIds?.has(provider.id))}
                now={now}
                onSelect={onSelectProvider}
              />
            );
          })}
        </div>

        {providers.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <EmptyState compact title={emptyTitle} className="bg-surface/95 shadow-sm" />
          </div>
        )}

        {disconnected && (
          <div
            role="status"
            aria-live="polite"
            className="absolute left-3 right-14 top-3 z-30 flex items-center gap-2 rounded-md border border-status-error-border bg-status-error-bg/95 px-3 py-1.5 text-caption font-medium text-status-error-fg shadow-sm"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-status-error" aria-hidden="true" />
            <span>Disconnected — displaying last known provider positions.</span>
          </div>
        )}

        <div className="absolute right-3 top-3 z-30 flex flex-col gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            onClick={handleZoomIn}
            aria-label="Zoom in map"
            className="bg-surface"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={handleZoomOut}
            aria-label="Zoom out map"
            className="bg-surface"
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={handleReset}
            aria-label="Reset map view"
            className="bg-surface"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="pointer-events-none absolute bottom-2 left-3 z-20 rounded-sm border border-border-default bg-surface/90 px-2 py-0.5 font-mono text-[10px] text-fg-muted tabular-nums">
          {Math.abs(bounds.minLat).toFixed(2)}{bounds.minLat >= 0 ? 'N' : 'S'}–
          {Math.abs(bounds.maxLat).toFixed(2)}{bounds.maxLat >= 0 ? 'N' : 'S'} ·{' '}
          {Math.abs(bounds.minLng).toFixed(2)}{bounds.minLng >= 0 ? 'E' : 'W'}–
          {Math.abs(bounds.maxLng).toFixed(2)}{bounds.maxLng >= 0 ? 'E' : 'W'} ·{' '}
          {Math.round(zoom * 100)}%
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-surface-subtle/50 px-3.5 py-2 text-caption text-fg-secondary">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {(Object.keys(markerColorClasses) as ProviderStatus[]).map((status) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn('h-2 w-2 rounded-full', markerColorClasses[status].dot)}
              />
              <span>{status.replace('_', ' ')}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full border border-dashed border-status-stale bg-status-stale/20"
            />
            <span>Stale</span>
          </span>
        </div>
        {routeOverlay && (
          <span className="font-mono text-[11px] text-primary-subtle-fg">
            Route: {routeOverlay.requestId}
          </span>
        )}
      </div>
    </div>
  );
}
