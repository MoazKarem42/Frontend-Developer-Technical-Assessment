'use client';

import { formatRelativeTime, formatShortDateTime, formatTimestamp } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

export interface DateTimeDisplayProps {
  value: string;
  mode?: 'short' | 'relative' | 'stacked' | 'full';
  now?: Date;
  className?: string;
}

export function DateTimeDisplay({
  value,
  mode = 'short',
  now,
  className,
}: DateTimeDisplayProps) {
  const full = formatTimestamp(value);
  const short = formatShortDateTime(value);
  const relative = formatRelativeTime(value, now);

  if (mode === 'stacked') {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <time
            dateTime={value}
            className={cn('inline-flex flex-col leading-tight tabular-nums cursor-default', className)}
          >
            <span className="text-table-cell text-fg">{short}</span>
            <span className="text-caption text-fg-muted">{relative}</span>
          </time>
        </TooltipTrigger>
        <TooltipContent>{full}</TooltipContent>
      </Tooltip>
    );
  }

  const label = mode === 'full' ? full : mode === 'relative' ? relative : short;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time
          dateTime={value}
          className={cn('whitespace-nowrap tabular-nums text-fg-secondary cursor-default', className)}
        >
          {label}
        </time>
      </TooltipTrigger>
      <TooltipContent>{full}</TooltipContent>
    </Tooltip>
  );
}
