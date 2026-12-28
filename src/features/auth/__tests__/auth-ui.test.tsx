import * as React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';
import { AuthProvider, useAuth } from '../hooks/use-auth';
import { LoginForm, resolveNextPath } from '../components/login-form';

const mockReplace = jest.fn();
let mockSearchParams = new URLSearchParams();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: jest.fn(),
  }),
  useSearchParams: () => mockSearchParams,
}));

function mockJsonResponse(status: number, payload: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status >= 200 && status < 300 ? 'OK' : 'Error',
    json: async () => payload,
  } as Response;
}

describe('Auth UI: LoginForm and AuthProvider', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockReplace.mockReset();
    mockSearchParams = new URLSearchParams();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function renderWithAuth(ui: React.ReactNode, queryClient?: QueryClient) {
    const client =
      queryClient ??
      new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      });

    return {
      queryClient: client,
      ...render(
        <QueryClientProvider client={client}>
          <AuthProvider>{ui}</AuthProvider>
        </QueryClientProvider>,
      ),
    };
  }

  it('shows validation errors, session expired banner, quick-fill behavior, failed login alert, and successful submit', async () => {
    const user = userEvent.setup();
    mockSearchParams = new URLSearchParams('reason=session_expired&next=%2F');

    let shouldFailLogin = true;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/me') {
        return mockJsonResponse(401, {
          error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
        });
      }
      if (url === '/api/auth/login' && init?.method === 'POST') {
        if (shouldFailLogin) {
          return mockJsonResponse(401, {
            error: { code: 'UNAUTHORIZED', message: 'Invalid email or password.' },
          });
        }
        return mockJsonResponse(200, {
          user: {
            id: 'usr-admin',
            email: 'admin@serviceops.local',
            name: 'Elena Rostova',
            role: 'ADMIN',
          },
          expiresAt: '2026-12-28T12:00:00.000Z',
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof fetch;

    renderWithAuth(<LoginForm />);

    // Session expired banner rendered from ?reason=session_expired
    expect(
      screen.getByText(/Your session has expired\. Please sign in again to continue\./i),
    ).toBeInTheDocument();

    // Validation errors on empty submit
    await user.click(screen.getByRole('button', { name: /^Sign in$/i }));
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();

    // Quick-fill Viewer then Admin
    await user.click(screen.getByRole('button', { name: /Fill Viewer/i }));
    expect(screen.getByLabelText(/Email address/i)).toHaveValue('viewer@serviceops.local');
    expect(screen.getByLabelText(/^Password/i)).toHaveValue('ViewerOps!2026');

    await user.click(screen.getByRole('button', { name: /Fill Admin/i }));
    expect(screen.getByLabelText(/Email address/i)).toHaveValue('admin@serviceops.local');
    expect(screen.getByLabelText(/^Password/i)).toHaveValue('AdminOps!2026');

    // Failed login shows alert
    await user.click(screen.getByRole('button', { name: /^Sign in$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(mockReplace).not.toHaveBeenCalled();

    // Successful login redirects to next path
    shouldFailLogin = false;
    await user.click(screen.getByRole('button', { name: /^Sign in$/i }));
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/');
    });
  });

  it('clears query cache and redirects to /login?reason=session_expired on global 401 SESSION_EXPIRED', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/me') {
        return mockJsonResponse(200, {
          user: {
            id: 'usr-admin',
            email: 'admin@serviceops.local',
            name: 'Elena Rostova',
            role: 'ADMIN',
          },
          expiresAt: '2026-12-28T12:00:00.000Z',
        });
      }
      if (url === '/api/requests') {
        return mockJsonResponse(401, {
          error: {
            code: 'SESSION_EXPIRED',
            message: 'Your session has expired. Please sign in again.',
          },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof fetch;

    function Probe() {
      const { user, isAuthenticated } = useAuth();
      return (
        <div>
          <span data-testid="auth-status">{isAuthenticated ? user?.email : 'signed-out'}</span>
        </div>
      );
    }

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(queryKeys.requests(), { cached: true });

    renderWithAuth(<Probe />, queryClient);

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('admin@serviceops.local');
    });
    expect(queryClient.getQueryData(queryKeys.requests())).toEqual({ cached: true });

    await act(async () => {
      await expect(apiFetch('/api/requests')).rejects.toThrow(
        'Your session has expired. Please sign in again.',
      );
    });

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/login?reason=session_expired');
    });
    expect(queryClient.getQueryData(queryKeys.requests())).toBeUndefined();
    expect(queryClient.getQueryData(queryKeys.authMe)).toBeNull();
  });

  it('sanitizes next redirect paths against control-char and open-redirect bypasses', () => {
    expect(resolveNextPath('/dashboard?tab=1')).toBe('/dashboard?tab=1');
    expect(resolveNextPath('/dashboard?tab=1#section')).toBe('/dashboard?tab=1#section');
    expect(resolveNextPath('/a/..//example.com')).toBe('/');
    expect(resolveNextPath('/x/../..//evil.com')).toBe('/');
    expect(resolveNextPath('/a/%2e%2e//example.com')).toBe('/');
    expect(resolveNextPath('/%09/example.com')).toBe('/');
    expect(resolveNextPath('/%0a/evil.com')).toBe('/');
    expect(resolveNextPath('/\t/example.com')).toBe('/');
    expect(resolveNextPath('//example.com')).toBe('/');
    expect(resolveNextPath('/\\example.com')).toBe('/');
    expect(resolveNextPath('/login?next=/')).toBe('/');
    expect(resolveNextPath('https://evil.example')).toBe('/');
    expect(resolveNextPath(null)).toBe('/');
  });
});
