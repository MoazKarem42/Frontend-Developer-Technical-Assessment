'use client';

import * as React from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';
import { RotateCcw } from 'lucide-react';
import type { RequestSortField, ServiceRequest, SortDirection } from '@/types';
import {
  Button,
  EmptyState,
  ErrorState,
  SortableTableHead,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui';
import { requestColumns, type RequestColumnMeta } from './requests-columns';

export interface RequestsTableProps {
  items: ServiceRequest[];
  loading: boolean;
  isFetching?: boolean;
  error: string | null;
  onRetry: () => void;
  retrying?: boolean;
  sortBy: RequestSortField;
  sortDir: SortDirection;
  onSortChange: (field: RequestSortField) => void;
  selectedRequestId: string | null;
  onRowClick: (request: ServiceRequest) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

export function RequestsTable({
  items,
  loading,
  isFetching = false,
  error,
  onRetry,
  retrying = false,
  sortBy,
  sortDir,
  onSortChange,
  selectedRequestId,
  onRowClick,
  hasActiveFilters,
  onClearFilters,
}: RequestsTableProps) {
  const sorting = React.useMemo<SortingState>(
    () => [{ id: sortBy, desc: sortDir === 'desc' }],
    [sortBy, sortDir],
  );

  const table = useReactTable({
    data: items,
    columns: requestColumns,
    state: { sorting },
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    getRowId: (row) => row.id,
  });

  if (error && items.length === 0) {
    return (
      <div className="p-4">
        <ErrorState
          title="Unable to load service requests"
          message={error}
          onRetry={onRetry}
          retrying={retrying}
        />
      </div>
    );
  }

  if (loading && items.length === 0) {
    return <TableSkeleton rows={8} columns={6} />;
  }

  if (!loading && items.length === 0) {
    return (
      <div className="p-4">
        <EmptyState
          title={hasActiveFilters ? 'No matching requests' : 'No service requests found'}
          description={
            hasActiveFilters
              ? 'No requests match your current search or status filter.'
              : 'Service requests will appear here once created.'
          }
          action={
            hasActiveFilters ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onClearFilters}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className={isFetching && !loading ? 'opacity-80 transition-opacity' : undefined}>
      {error && (
        <div className="p-3 pb-0">
          <ErrorState
            variant="inline"
            title="Refresh failed"
            message={error}
            onRetry={onRetry}
            retrying={retrying}
          />
        </div>
      )}
      <Table aria-label="Service requests">
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const meta = header.column.columnDef.meta as RequestColumnMeta | undefined;
                const label = flexRender(header.column.columnDef.header, header.getContext());

                if (meta?.sortField) {
                  const activeDirection = sortBy === meta.sortField ? sortDir : false;
                  return (
                    <SortableTableHead
                      key={header.id}
                      sortDirection={activeDirection}
                      onSort={() => onSortChange(meta.sortField!)}
                    >
                      {label}
                    </SortableTableHead>
                  );
                }

                return <TableHead key={header.id}>{label}</TableHead>;
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => {
            const request = row.original;
            const isSelected = selectedRequestId === request.id;

            return (
              <TableRow
                key={row.id}
                interactive
                selected={isSelected}
                onClick={() => onRowClick(request)}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {cell.column.id === 'id' ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onRowClick(request);
                        }}
                        aria-label={`Inspect request ${request.id} for ${request.customerName}`}
                        aria-pressed={isSelected}
                        className="rounded-sm font-mono text-mono-sm text-fg underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                      >
                        {request.id}
                      </button>
                    ) : (
                      flexRender(cell.column.columnDef.cell, cell.getContext())
                    )}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
