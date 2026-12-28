import { NextRequest } from 'next/server';
import { requireSession } from '@/lib/server/auth';
import { jsonError, jsonOk, zodFieldErrors } from '@/lib/server/http';
import { listRequests } from '@/lib/server/store';
import { requestsQuerySchema } from '@/lib/validation';

function paramOrUndefined(searchParams: URLSearchParams, key: string): string | undefined {
  const value = searchParams.get(key);
  return value === null ? undefined : value;
}

export async function GET(request: NextRequest) {
  const auth = requireSession(request);
  if (!auth.ok) {
    return auth.response;
  }

  const sp = request.nextUrl.searchParams;
  const parsed = requestsQuerySchema.safeParse({
    search: paramOrUndefined(sp, 'search'),
    status: paramOrUndefined(sp, 'status'),
    sortBy: paramOrUndefined(sp, 'sortBy'),
    sortDir: paramOrUndefined(sp, 'sortDir'),
    page: paramOrUndefined(sp, 'page'),
    pageSize: paramOrUndefined(sp, 'pageSize'),
  });

  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Invalid query parameters.',
      zodFieldErrors(parsed.error),
    );
  }

  return jsonOk(listRequests(parsed.data));
}
