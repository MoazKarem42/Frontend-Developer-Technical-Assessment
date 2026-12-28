'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import type {
  RequestSortField,
  RequestStatus,
  RequestsQueryParams,
  ServiceRequest,
  SortDirection,
} from '@/types';
import { ApiError } from '@/lib/api-client';
import { useAuth } from '@/features/auth';
import { Button, Card, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { FilterBar } from '@/components/operations';
import { useRequests } from '../hooks/use-requests';
import { useRequestDetail } from '../hooks/use-request-detail';
import { SummaryCards } from './summary-cards';
import { RequestsTable } from './requests-table';
import { RequestsPagination } from './requests-pagination';
import { RequestDetailSheet } from './request-detail-sheet';

const DEFAULT_PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

export interface RequestsWorkspaceProps {
  onSelectRequest?: (request: ServiceRequest | null) => void;
}

export function RequestsWorkspace({ onSelectRequest }: RequestsWorkspaceProps) {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlRequestId = searchParams.get('requestId');

  const [searchInput, setSearchInput] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<RequestStatus | 'ALL'>('ALL');
  const [sortBy, setSortBy] = React.useState<RequestSortField>('updatedAt');
  const [sortDir, setSortDir] = React.useState<SortDirection>('desc');
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_PAGE_SIZE);

  React.useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) {
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const queryParams = React.useMemo<RequestsQueryParams>(
    () => ({
      search: debouncedSearch || undefined,
      status: statusFilter,
      sortBy,
      sortDir,
      page,
      pageSize,
    }),
    [debouncedSearch, statusFilter, sortBy, sortDir, page, pageSize],
  );

  const requestsQuery = useRequests(queryParams, { enabled: isAuthenticated });
  const selectedDetailQuery = useRequestDetail(isAuthenticated ? urlRequestId : null);

  const data = requestsQuery.data;
  const items = React.useMemo(() => data?.items ?? [], [data?.items]);
  const summary = data?.summary;
  const pagination = data?.pagination;

  const selectedRequest = React.useMemo<ServiceRequest | null>(() => {
    if (!urlRequestId) return null;
    if (selectedDetailQuery.data?.item) return selectedDetailQuery.data.item;
    return items.find((item) => item.id === urlRequestId) ?? null;
  }, [urlRequestId, selectedDetailQuery.data?.item, items]);

  React.useEffect(() => {
    onSelectRequest?.(selectedRequest);
  }, [selectedRequest, onSelectRequest]);

  const updateUrlRequestId = React.useCallback(
    (nextId: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (nextId) {
        params.set('requestId', nextId);
      } else {
        params.delete('requestId');
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const handleStatusChange = React.useCallback((nextStatus: RequestStatus | 'ALL') => {
    setStatusFilter(nextStatus);
    setPage(1);
  }, []);

  const handleSortChange = React.useCallback(
    (field: RequestSortField) => {
      if (sortBy === field) {
        setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortBy(field);
        setSortDir(field === 'createdAt' || field === 'updatedAt' ? 'desc' : 'asc');
      }
      setPage(1);
    },
    [sortBy],
  );

  const handleResetFilters = React.useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setPage(1);
  }, []);

  const handlePageSizeChange = React.useCallback((nextSize: number) => {
    setPageSize(nextSize);
    setPage(1);
  }, []);

  const handleRowClick = React.useCallback(
    (request: ServiceRequest) => {
      updateUrlRequestId(request.id);
    },
    [updateUrlRequestId],
  );

  const handleSheetOpenChange = React.useCallback(
    (open: boolean) => {
      if (!open) {
        updateUrlRequestId(null);
      }
    },
    [updateUrlRequestId],
  );

  const errorMessage = requestsQuery.error
    ? requestsQuery.error instanceof ApiError
      ? requestsQuery.error.message
      : requestsQuery.error.message || 'Could not load service requests.'
    : null;

  const hasActiveFilters = searchInput.trim().length > 0 || statusFilter !== 'ALL';

  return (
    <div className="space-y-5">
      <SummaryCards
        summary={summary}
        activeStatus={statusFilter}
        loading={requestsQuery.isLoading}
        onSelectStatus={handleStatusChange}
      />

      <Card className="overflow-hidden">
        <CardHeader density="compact" className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Service Requests</CardTitle>
              <CardDescription className="mt-0.5">
                Filter, sort, and inspect requests across all lifecycle statuses. Click any row to
                view coordinates and actions.
              </CardDescription>
            </div>
            {summary && (
              <span className="text-caption font-medium text-fg-muted tabular-nums">
                {summary.total} total requests
              </span>
            )}
          </div>

          <FilterBar
            search={searchInput}
            onSearchChange={setSearchInput}
            statusFilter={statusFilter}
            onStatusFilterChange={handleStatusChange}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
            actions={
              <Button
                variant="outline"
                size="sm"
                loading={requestsQuery.isFetching && !requestsQuery.isLoading}
                onClick={() => {
                  void requestsQuery.refetch();
                }}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Refresh
              </Button>
            }
          />
        </CardHeader>

        <RequestsTable
          items={items}
          loading={requestsQuery.isLoading}
          isFetching={requestsQuery.isFetching}
          error={errorMessage}
          onRetry={() => {
            void requestsQuery.refetch();
          }}
          retrying={requestsQuery.isFetching}
          sortBy={sortBy}
          sortDir={sortDir}
          onSortChange={handleSortChange}
          selectedRequestId={urlRequestId}
          onRowClick={handleRowClick}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={handleResetFilters}
        />

        {pagination && (items.length > 0 || pagination.total > 0) && (
          <RequestsPagination
            pagination={pagination}
            disabled={requestsQuery.isFetching}
            onPageChange={setPage}
            onPageSizeChange={handlePageSizeChange}
          />
        )}
      </Card>

      <RequestDetailSheet
        requestId={urlRequestId}
        open={Boolean(urlRequestId)}
        onOpenChange={handleSheetOpenChange}
      />
    </div>
  );
}
