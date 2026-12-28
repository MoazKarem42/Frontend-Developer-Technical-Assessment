import * as React from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, disabled, ...props }, ref) => (
    <textarea
      ref={ref}
      disabled={disabled}
      aria-invalid={error || props['aria-invalid'] || undefined}
      className={cn(
        'flex min-h-[84px] w-full rounded-md border bg-surface px-3 py-2 text-body-sm text-fg shadow-xs transition-colors resize-y',
        'placeholder:text-fg-muted',
        'hover:border-border-strong',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-0 focus-visible:border-border-focus',
        'disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-fg-disabled disabled:hover:border-border-default',
        error
          ? 'border-status-error focus-visible:ring-status-error focus-visible:border-status-error'
          : 'border-border-default',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';

export { Textarea };
