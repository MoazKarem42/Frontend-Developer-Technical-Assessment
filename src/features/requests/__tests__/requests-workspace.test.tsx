import * as React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PaginatedRequestsResponse, ServiceRequest } from '@/types';
import { TooltipProvider } from '@/components/ui';
import { RequestsWorkspace } from '../components/requests-workspace';

const mockReplace = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: jest.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: {
      id: 'usr-admin',
      email: 'admin@serviceops.local',
      name: 'Elena Rostova',
      role: 'ADMIN',
    },
    expiresAt: '2026-12-28T12:00:00.000Z',
    isLoading: false,
    isAuthenticated: true,
    isAdmin: true,
    refetchAuth: jest.fn(),
    setSession: jest.fn(),
    clearSession: jest.fn(),
  }),
}));

const SAMPLE_ITEMS: ServiceRequest[] = [
  {
    id: 'REQ-1001',
    customerName: 'Apex Medical Labs',
    assignedProviderId: 'PRV-01',
    assignedProviderName: 'Marcus Vance',
    status: 'PENDING',
    pickup: { lat: 37.7892, lng: -122.4014 },
    destination: { lat: 37.7568, lng: -122.4312 },
    createdAt: '2026-12-28T09:42:00.000Z',
    updatedAt: '2026-12-28T09:57:00.000Z',
    sequence: 1,
  },
  {
    id: 'REQ-1002',
    customerName: 'Brightleaf Grocers',
    assignedProviderId: null,
    assignedProviderName: null,
    status: 'PENDING',
    pickup: { lat: 37.7422, lng: -122.4231 },
    destination: { lat: 37.7798, lng: -122.4512 },
    createdAt: '2026-12-28T09:38:00.000Z',
    updatedAt: '2026-12-28T09:55:00.000Z',
    sequence: 1,
  },
];

const DEFAULT_SUMMARY = {
  pending: 10,
  accepted: 9,
  completed: 10,
  cancelled: 7,
  total: 36,
};

function makeListResponse(
  overrides: Partial<PaginatedRequestsResponse> = {},
): PaginatedRequestsResponse {
  return {
    items: SAMPLE_ITEMS,
    pagination: {
      page: 1,
      pageSize: 10,
      total: 24,
      totalPages: 3,
      hasNext: true,
      hasPrev: false,
    },
    summary: DEFAULT_SUMMARY,
    serverTime: '2026-12-28T10:00:00.000Z',
    ...overrides,
  };
}

function mockOkResponse(payload: unknown): Response {
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    json: async () => payload,
  } as Response;
}

function mockErrorResponse(status: number, code: string, message: string): Response {
  return {
    ok: false,
    status,
    statusText: 'Error',
    json: async () => ({ error: { code, message } }),
  } as Response;
}

function renderWorkspace() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <RequestsWorkspace />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('RequestsWorkspace', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    mockReplace.mockReset();
  });

  it('renders loading skeletons then populates all 6 table columns and KPI summary cards', async () => {
    let resolveFetch!: (res: Response) => void;
    const pendingFetch = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });

    globalThis.fetch = jest.fn(() => pendingFetch) as typeof fetch;

    renderWorkspace();

    // Loading state renders KPI section before table data arrives
    expect(screen.getByLabelText('Request summary counts')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Service requests' })).not.toBeInTheDocument();

    resolveFetch(mockOkResponse(makeListResponse()));

    const table = await screen.findByRole('table', { name: 'Service requests' });
    expect(within(table).getByText('Request ID')).toBeInTheDocument();
    expect(within(table).getByText('Customer')).toBeInTheDocument();
    expect(within(table).getByText('Assigned Provider')).toBeInTheDocument();
    expect(within(table).getByText('Status')).toBeInTheDocument();
    expect(within(table).getByText('Created')).toBeInTheDocument();
    expect(within(table).getByText('Last Updated')).toBeInTheDocument();

    expect(within(table).getByText('REQ-1001')).toBeInTheDocument();
    expect(within(table).getByText('Apex Medical Labs')).toBeInTheDocument();
    expect(within(table).getByText('Marcus Vance')).toBeInTheDocument();
    expect(within(table).getByText('REQ-1002')).toBeInTheDocument();
    expect(within(table).getByText('Unassigned')).toBeInTheDocument();

    const kpiSection = screen.getByLabelText('Request summary counts');
    expect(within(kpiSection).getByRole('button', { name: /Pending/i })).toHaveTextContent('10');
    expect(within(kpiSection).getByRole('button', { name: /Accepted/i })).toHaveTextContent('9');
    expect(within(kpiSection).getByRole('button', { name: /Completed/i })).toHaveTextContent('10');
    expect(within(kpiSection).getByRole('button', { name: /Cancelled/i })).toHaveTextContent('7');
  });

  it('passes search, status filter, KPI card toggle, sort, and pagination query params to the API', async () => {
    const user = userEvent.setup();
    const requestedUrls: string[] = [];

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      requestedUrls.push(url);
      const parsed = new URL(url, 'http://localhost:3000');
      const page = Number(parsed.searchParams.get('page') ?? '1');
      return mockOkResponse(
        makeListResponse({
          pagination: {
            page,
            pageSize: 10,
            total: 24,
            totalPages: 3,
            hasNext: page < 3,
            hasPrev: page > 1,
          },
        }),
      );
    }) as typeof fetch;

    renderWorkspace();
    await screen.findByRole('table', { name: 'Service requests' });

    // Search (debounced)
    const searchInput = screen.getByLabelText('Search requests');
    await user.type(searchInput, 'Apex');
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('search=Apex'))).toBe(true);
    });

    // Clear search
    await user.clear(searchInput);
    await waitFor(() => {
      const last = requestedUrls[requestedUrls.length - 1] ?? '';
      expect(last).not.toContain('search=');
    });

    // KPI card toggle -> status=PENDING, click again -> status=ALL
    const kpiSection = screen.getByLabelText('Request summary counts');
    const pendingCard = within(kpiSection).getByRole('button', { name: /Pending/i });
    await user.click(pendingCard);
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('status=PENDING'))).toBe(true);
    });

    await user.click(pendingCard);
    await waitFor(() => {
      const last = requestedUrls[requestedUrls.length - 1] ?? '';
      expect(last).toContain('status=ALL');
    });

    // Status filter dropdown -> ACCEPTED
    await user.click(screen.getByRole('combobox', { name: 'Filter by status' }));
    await user.click(await screen.findByRole('option', { name: 'Accepted' }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('status=ACCEPTED'))).toBe(true);
    });

    // Sort column click -> customerName asc then desc
    await user.click(screen.getByRole('button', { name: /Customer/i }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('sortBy=customerName&sortDir=asc'))).toBe(true);
    });
    await user.click(screen.getByRole('button', { name: /Customer/i }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('sortBy=customerName&sortDir=desc'))).toBe(true);
    });

    // Pagination Next -> page=2, Prev -> page=1
    await user.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('page=2'))).toBe(true);
    });
    await user.click(screen.getByRole('button', { name: /Prev/i }));
    await waitFor(() => {
      const last = requestedUrls[requestedUrls.length - 1] ?? '';
      expect(last).toContain('page=1');
    });
  });

  it('shows empty state when filters match nothing and recovers via Clear filters', async () => {
    const user = userEvent.setup();

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('search=NoMatch')) {
        return mockOkResponse(
          makeListResponse({
            items: [],
            pagination: {
              page: 1,
              pageSize: 10,
              total: 0,
              totalPages: 1,
              hasNext: false,
              hasPrev: false,
            },
          }),
        );
      }
      return mockOkResponse(makeListResponse());
    }) as typeof fetch;

    renderWorkspace();
    await screen.findByText('REQ-1001');

    await user.type(screen.getByLabelText('Search requests'), 'NoMatch');
    expect(await screen.findByText('No matching requests')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(await screen.findByText('REQ-1001')).toBeInTheDocument();
  });

  it('displays ErrorState on API failure and recovers cleanly when clicking Retry', async () => {
    const user = userEvent.setup();
    let attempt = 0;

    globalThis.fetch = jest.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        return mockErrorResponse(500, 'INTERNAL_ERROR', 'Upstream requests service unavailable.');
      }
      return mockOkResponse(makeListResponse());
    }) as typeof fetch;

    renderWorkspace();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Unable to load service requests')).toBeInTheDocument();
    expect(within(alert).getByText('Upstream requests service unavailable.')).toBeInTheDocument();

    await user.click(within(alert).getByRole('button', { name: /Retry/i }));
    expect(await screen.findByText('REQ-1001')).toBeInTheDocument();
  });
});
