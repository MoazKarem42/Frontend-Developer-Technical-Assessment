import { MapPin } from 'lucide-react';
import type { Coordinates } from '@/types';
import { formatCoordinates, formatCount } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface NumericDisplayProps {
  value: number;
  mono?: boolean;
  className?: string;
}

export function NumericDisplay({ value, mono = false, className }: NumericDisplayProps) {
  return (
    <span className={cn('tabular-nums', mono && 'font-mono text-mono-sm', className)}>
      {formatCount(value)}
    </span>
  );
}

export interface CoordinatePairProps {
  coordinates: Coordinates;
  precision?: number;
  showIcon?: boolean;
  className?: string;
}

export function CoordinatePair({
  coordinates,
  precision = 4,
  showIcon = false,
  className,
}: CoordinatePairProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-sm bg-surface-subtle px-1.5 py-0.5 font-mono text-mono-sm text-fg-secondary tabular-nums',
        className,
      )}
    >
      {showIcon && <MapPin className="h-3 w-3 shrink-0 text-fg-muted" aria-hidden="true" />}
      <span>{formatCoordinates(coordinates, precision)}</span>
    </span>
  );
}
