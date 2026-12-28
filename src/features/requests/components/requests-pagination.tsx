'use client';

import type { PaginationMeta } from '@/types';
import { Pagination } from '@/components/ui';

export interface RequestsPaginationProps {
  pagination: PaginationMeta;
  disabled?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

export function RequestsPagination({
  pagination,
  disabled = false,
  onPageChange,
  onPageSizeChange,
}: RequestsPaginationProps) {
  return (
    <Pagination
      page={pagination.page}
      pageSize={pagination.pageSize}
      total={pagination.total}
      totalPages={pagination.totalPages}
      disabled={disabled}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
    />
  );
}
