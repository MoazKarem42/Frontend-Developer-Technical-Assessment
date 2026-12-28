import { AlertTriangle, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  variant?: 'card' | 'inline';
  className?: string;
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
  retryLabel = 'Retry',
  retrying = false,
  variant = 'card',
  className,
}: ErrorStateProps) {
  if (variant === 'inline') {
    return (
      <div
        role="alert"
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 rounded-md border border-status-error-border bg-status-error-bg px-3.5 py-2.5 text-body-sm text-status-error-fg',
          className,
        )}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-error" aria-hidden="true" />
          <div className="min-w-0">
            {title && <span className="font-semibold mr-1.5">{title}:</span>}
            <span>{message}</span>
          </div>
        </div>
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            loading={retrying}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            className="shrink-0 bg-surface"
          >
            {retryLabel}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-status-error-border bg-status-error-bg/60 px-6 py-10 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-status-error-border bg-surface text-status-error shadow-xs">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-card-title text-fg">{title}</h3>
      <p className="mt-1 max-w-md text-body-sm text-fg-secondary">{message}</p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          loading={retrying}
          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          className="mt-4 bg-surface"
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
