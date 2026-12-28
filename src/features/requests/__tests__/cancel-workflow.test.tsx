import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AuthUser, ServiceRequest } from '@/types';
import { queryKeys } from '@/lib/query-client';
import { TooltipProvider } from '@/components/ui';
import { RequestDetailSheet } from '../components/request-detail-sheet';

let mockAuthState: {
  user: AuthUser;
  isAdmin: boolean;
} = {
  user: {
    id: 'usr-admin',
    email: 'admin@serviceops.local',
    name: 'Elena Rostova',
    role: 'ADMIN',
  },
  isAdmin: true,
};

jest.mock('@/features/auth', () => ({
  useAuth: () => ({
    ...mockAuthState,
    expiresAt: '2026-12-28T12:00:00.000Z',
    isLoading: false,
    isAuthenticated: true,
    refetchAuth: jest.fn(),
    setSession: jest.fn(),
    clearSession: jest.fn(),
  }),
}));

const PENDING_REQUEST: ServiceRequest = {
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
};

function mockJsonResponse(status: number, payload: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status >= 200 && status < 300 ? 'OK' : 'Error',
    json: async () => payload,
  } as Response;
}

describe('RequestDetailSheet and CancelRequestDialog workflow', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockAuthState = {
      user: {
        id: 'usr-admin',
        email: 'admin@serviceops.local',
        name: 'Elena Rostova',
        role: 'ADMIN',
      },
      isAdmin: true,
    };
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('prevents duplicate POSTs on rapid double-click, shows loading state, invalidates queries, and closes dialog', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

    let resolveCancel!: (res: Response) => void;
    let cancelCalls = 0;

    globalThis.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/requests/REQ-1001' && (!init?.method || init.method === 'GET')) {
        return Promise.resolve(
          mockJsonResponse(200, {
            item: PENDING_REQUEST,
            serverTime: '2026-12-28T10:00:00.000Z',
          }),
        );
      }
      if (url === '/api/requests/REQ-1001/cancel' && init?.method === 'POST') {
        cancelCalls += 1;
        return new Promise<Response>((resolve) => {
          resolveCancel = resolve;
        });
      }
      return Promise.resolve(
        mockJsonResponse(200, {
          items: [],
          pagination: { page: 1, pageSize: 10, total: 0, totalPages: 1, hasNext: false, hasPrev: false },
          summary: { pending: 9, accepted: 9, completed: 10, cancelled: 8, total: 36 },
          serverTime: '2026-12-28T10:00:05.000Z',
        }),
      );
    }) as typeof fetch;

    render(
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <RequestDetailSheet requestId="REQ-1001" open onOpenChange={jest.fn()} />
        </TooltipProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Apex Medical Labs')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Cancel request/i }));
    expect(await screen.findByText('Cancel request REQ-1001?')).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/Cancellation reason/i),
      'Customer cancelled pickup',
    );

    const confirmButton = screen.getByRole('button', { name: /Confirm cancellation/i });

    // Rapid synchronous double-click before state commits
    fireEvent.click(confirmButton);
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(cancelCalls).toBe(1);
    });

    expect(screen.getByRole('button', { name: /Cancelling/i })).toBeDisabled();

    resolveCancel(
      mockJsonResponse(200, {
        item: {
          ...PENDING_REQUEST,
          status: 'CANCELLED',
          cancellationReason: 'Customer cancelled pickup',
          cancelledBy: 'Elena Rostova',
          updatedAt: '2026-12-28T10:00:05.000Z',
          sequence: 2,
        },
        summary: {
          pending: 9,
          accepted: 9,
          completed: 10,
          cancelled: 8,
          total: 36,
        },
      }),
    );

    await waitFor(() => {
      expect(screen.queryByText('Cancel request REQ-1001?')).not.toBeInTheDocument();
    });

    expect(cancelCalls).toBe(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.requests() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.requestDetail('REQ-1001') });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.providers });
  });

  it('displays clear inline error feedback on 409 CONFLICT and 403 FORBIDDEN cancellation failures', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    let failMode: '409' | '403' = '409';

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/requests/REQ-1001' && (!init?.method || init.method === 'GET')) {
        return mockJsonResponse(200, {
          item: PENDING_REQUEST,
          serverTime: '2026-12-28T10:00:00.000Z',
        });
      }
      if (url === '/api/requests/REQ-1001/cancel' && init?.method === 'POST') {
        if (failMode === '409') {
          return mockJsonResponse(409, {
            error: {
              code: 'CONFLICT',
              message: 'Request REQ-1001 cannot be cancelled because its status is ACCEPTED.',
            },
          });
        }
        return mockJsonResponse(403, {
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to perform this action.',
          },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof fetch;

    render(
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <RequestDetailSheet requestId="REQ-1001" open onOpenChange={jest.fn()} />
        </TooltipProvider>
      </QueryClientProvider>,
    );

    await screen.findByText('Apex Medical Labs');
    await user.click(screen.getByRole('button', { name: /Cancel request/i }));

    await user.click(screen.getByRole('button', { name: /Confirm cancellation/i }));
    const conflictAlert = await screen.findByRole('alert');
    expect(conflictAlert).toHaveTextContent(
      'Request REQ-1001 cannot be cancelled because its status is ACCEPTED.',
    );

    failMode = '403';
    await user.click(screen.getByRole('button', { name: /Confirm cancellation/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'You do not have permission to perform this action.',
      );
    });
  });

  it('shows ReadOnlyPermissionNotice and hides Cancel button for Read-only Viewer', async () => {
    mockAuthState = {
      user: {
        id: 'usr-viewer',
        email: 'viewer@serviceops.local',
        name: 'Daniel Brooks',
        role: 'VIEWER',
      },
      isAdmin: false,
    };

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    globalThis.fetch = jest.fn(async () =>
      mockJsonResponse(200, {
        item: PENDING_REQUEST,
        serverTime: '2026-12-28T10:00:00.000Z',
      }),
    ) as typeof fetch;

    render(
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <RequestDetailSheet requestId="REQ-1001" open onOpenChange={jest.fn()} />
        </TooltipProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Apex Medical Labs')).toBeInTheDocument();
    expect(screen.getByText(/Read-only access\./i)).toBeInTheDocument();
    expect(
      screen.getByText(/Only Operations Admin accounts can cancel pending requests\./i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cancel request/i })).not.toBeInTheDocument();
  });
});
