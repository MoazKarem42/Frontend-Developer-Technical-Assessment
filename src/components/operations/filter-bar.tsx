'use client';

import * as React from 'react';
import { RotateCcw } from 'lucide-react';
import type { RequestStatus } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/ui/search-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  statusFilter: RequestStatus | 'ALL';
  onStatusFilterChange: (value: RequestStatus | 'ALL') => void;
  onResetFilters?: () => void;
  hasActiveFilters?: boolean;
  disabled?: boolean;
  actions?: React.ReactNode;
  className?: string;
}

export function FilterBar({
  search,
  onSearchChange,
  searchPlaceholder = 'Search ID, customer, or provider...',
  statusFilter,
  onStatusFilterChange,
  onResetFilters,
  hasActiveFilters,
  disabled = false,
  actions,
  className,
}: FilterBarProps) {
  const showReset =
    onResetFilters && (hasActiveFilters ?? (search.trim().length > 0 || statusFilter !== 'ALL'));

  return (
    <div
      className={cn(
        'flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
        <div className="w-full sm:max-w-xs">
          <SearchInput
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            onClear={() => onSearchChange('')}
            placeholder={searchPlaceholder}
            aria-label="Search requests"
            disabled={disabled}
          />
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={statusFilter}
            onValueChange={(value) => onStatusFilterChange(value as RequestStatus | 'ALL')}
            disabled={disabled}
          >
            <SelectTrigger aria-label="Filter by status" className="w-full sm:w-[168px]">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="ACCEPTED">Accepted</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          {showReset && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              disabled={disabled}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
