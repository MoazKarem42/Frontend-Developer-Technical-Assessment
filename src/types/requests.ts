export type RequestStatus = 'PENDING' | 'ACCEPTED' | 'COMPLETED' | 'CANCELLED';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface ServiceRequest {
  id: string;
  customerName: string;
  assignedProviderId: string | null;
  assignedProviderName: string | null;
  status: RequestStatus;
  pickup: Coordinates;
  destination: Coordinates;
  notes?: string;
  cancellationReason?: string;
  cancelledBy?: string;
  createdAt: string;
  updatedAt: string;
  sequence: number;
}

export interface RequestSummaryCounts {
  pending: number;
  accepted: number;
  completed: number;
  cancelled: number;
  total: number;
}

export type RequestSortField =
  | 'id'
  | 'customerName'
  | 'status'
  | 'createdAt'
  | 'updatedAt';

export type SortDirection = 'asc' | 'desc';

export interface RequestsQueryParams {
  search?: string;
  status?: RequestStatus | 'ALL';
  sortBy?: RequestSortField;
  sortDir?: SortDirection;
  page?: number;
  pageSize?: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginatedRequestsResponse {
  items: ServiceRequest[];
  pagination: PaginationMeta;
  summary: RequestSummaryCounts;
  serverTime: string;
}
