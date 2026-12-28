import { z } from 'zod';

export const coordinatesSchema = z.object({
  lat: z.number().finite(),
  lng: z.number().finite(),
});

export const requestStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'COMPLETED', 'CANCELLED']);
export const providerStatusSchema = z.enum(['AVAILABLE', 'EN_ROUTE', 'BUSY', 'OFFLINE']);

export const loginSchema = z.object({
  email: z.string().trim().max(254, 'Email must be 254 characters or fewer.').email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.').max(128, 'Password must be 128 characters or fewer.'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const cancelRequestSchema = z.object({
  reason: z.string().trim().max(240, 'Reason must be 240 characters or fewer.').optional(),
});

export type CancelRequestInput = z.infer<typeof cancelRequestSchema>;

export const requestsQuerySchema = z.object({
  search: z.string().trim().max(200, 'Search query must be 200 characters or fewer.').optional(),
  status: z.enum(['ALL', 'PENDING', 'ACCEPTED', 'COMPLETED', 'CANCELLED']).default('ALL'),
  sortBy: z.enum(['id', 'customerName', 'status', 'createdAt', 'updatedAt']).default('updatedAt'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type ValidatedRequestsQuery = z.infer<typeof requestsQuerySchema>;

export const providerLocationEventSchema = z.object({
  eventId: z.string().min(1),
  entityType: z.literal('provider'),
  entityId: z.string().min(1),
  sequence: z.number().int().nonnegative(),
  timestamp: z.string().min(1),
  payload: z.object({
    status: providerStatusSchema,
    location: coordinatesSchema,
    activeRequestId: z.string().nullable(),
    lastLocationAt: z.string().min(1).optional(),
  }),
});

export const requestStatusEventSchema = z.object({
  eventId: z.string().min(1),
  entityType: z.literal('request'),
  entityId: z.string().min(1),
  sequence: z.number().int().nonnegative(),
  timestamp: z.string().min(1),
  payload: z.object({
    status: requestStatusSchema,
    assignedProviderId: z.string().nullable(),
    assignedProviderName: z.string().nullable(),
    cancellationReason: z.string().optional(),
    cancelledBy: z.string().optional(),
  }),
});

export const liveEventSchema = z.discriminatedUnion('entityType', [
  providerLocationEventSchema,
  requestStatusEventSchema,
]);
