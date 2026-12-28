'use client';

import * as React from 'react';
import { Search, X } from 'lucide-react';
import { Input, type InputProps } from './input';

export interface SearchInputProps extends Omit<InputProps, 'type' | 'leftIcon' | 'rightElement'> {
  onClear?: () => void;
}

const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ value, defaultValue, onClear, onChange, placeholder = 'Search...', disabled, ...props }, ref) => {
    const [internalValue, setInternalValue] = React.useState(
      typeof defaultValue === 'string' ? defaultValue : '',
    );
    const isControlled = value !== undefined;
    const currentValue = isControlled ? String(value) : internalValue;
    const showClear = currentValue.length > 0 && !disabled;

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (!isControlled) {
        setInternalValue(event.target.value);
      }
      onChange?.(event);
    };

    const handleClear = () => {
      if (!isControlled) {
        setInternalValue('');
      }
      onClear?.();
    };

    return (
      <Input
        ref={ref}
        type="search"
        value={currentValue}
        onChange={handleChange}
        disabled={disabled}
        placeholder={placeholder}
        leftIcon={<Search className="h-4 w-4" />}
        rightElement={
          showClear ? (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-surface-subtle hover:text-fg"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : undefined
        }
        className="[&::-webkit-search-cancel-button]:hidden"
        {...props}
      />
    );
  },
);
SearchInput.displayName = 'SearchInput';

export { SearchInput };
