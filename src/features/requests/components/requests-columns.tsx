'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { RequestSortField, ServiceRequest } from '@/types';
import { DateTimeDisplay } from '@/components/ui';
import { RequestStatusBadge } from '@/components/operations';

export interface RequestColumnMeta {
  sortField?: RequestSortField;
}

export const requestColumns: ColumnDef<ServiceRequest>[] = [
  {
    accessorKey: 'id',
    header: 'Request ID',
    meta: { sortField: 'id' } satisfies RequestColumnMeta,
    cell: ({ row }) => (
      <span className="font-mono text-mono-sm text-fg">{row.original.id}</span>
    ),
  },
  {
    accessorKey: 'customerName',
    header: 'Customer',
    meta: { sortField: 'customerName' } satisfies RequestColumnMeta,
    cell: ({ row }) => (
      <span className="font-medium text-fg">{row.original.customerName}</span>
    ),
  },
  {
    accessorKey: 'assignedProviderName',
    header: 'Assigned Provider',
    enableSorting: false,
    cell: ({ row }) => {
      const { assignedProviderName } = row.original;
      return assignedProviderName ? (
        <span className="text-fg-secondary">{assignedProviderName}</span>
      ) : (
        <span className="italic text-fg-muted">Unassigned</span>
      );
    },
  },
  {
    accessorKey: 'status',
    header: 'Status',
    meta: { sortField: 'status' } satisfies RequestColumnMeta,
    cell: ({ row }) => <RequestStatusBadge status={row.original.status} size="sm" />,
  },
  {
    accessorKey: 'createdAt',
    header: 'Created',
    meta: { sortField: 'createdAt' } satisfies RequestColumnMeta,
    cell: ({ row }) => <DateTimeDisplay value={row.original.createdAt} mode="short" />,
  },
  {
    accessorKey: 'updatedAt',
    header: 'Last Updated',
    meta: { sortField: 'updatedAt' } satisfies RequestColumnMeta,
    cell: ({ row }) => <DateTimeDisplay value={row.original.updatedAt} mode="stacked" />,
  },
];
