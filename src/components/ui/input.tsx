import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', error, leftIcon, rightElement, disabled, ...props }, ref) => {
    const hasAdornments = Boolean(leftIcon || rightElement);

    const inputElement = (
      <input
        ref={ref}
        type={type}
        disabled={disabled}
        aria-invalid={error || props['aria-invalid'] || undefined}
        className={cn(
          'flex h-9 w-full rounded-md border bg-surface px-3 py-1.5 text-body-sm text-fg shadow-xs transition-colors',
          'placeholder:text-fg-muted',
          'hover:border-border-strong',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-0 focus-visible:border-border-focus',
          'disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-fg-disabled disabled:hover:border-border-default',
          error
            ? 'border-status-error focus-visible:ring-status-error focus-visible:border-status-error'
            : 'border-border-default',
          leftIcon && 'pl-9',
          rightElement && 'pr-9',
          className,
        )}
        {...props}
      />
    );

    if (!hasAdornments) {
      return inputElement;
    }

    return (
      <div className="relative flex w-full items-center">
        {leftIcon && (
          <span
            className="pointer-events-none absolute left-3 inline-flex items-center text-fg-muted"
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}
        {inputElement}
        {rightElement && (
          <span className="absolute right-1.5 inline-flex items-center">{rightElement}</span>
        )}
      </div>
    );
  },
);
Input.displayName = 'Input';

export { Input };
