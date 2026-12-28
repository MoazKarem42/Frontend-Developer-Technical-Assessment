import { scryptSync } from 'node:crypto';
import type { AuthUser, Provider, RequestStatus, ServiceRequest } from '@/types';

export interface SeededUser extends AuthUser {
  passwordSalt: string;
  passwordHash: string;
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex');
}

export function createSeedUsers(): SeededUser[] {
  const adminSalt = 'serviceops-salt-admin-2026';
  const viewerSalt = 'serviceops-salt-viewer-2026';

  return [
    {
      id: 'usr-admin',
      email: 'admin@serviceops.local',
      name: 'Elena Rostova',
      role: 'ADMIN',
      passwordSalt: adminSalt,
      passwordHash: hashPassword('AdminOps!2026', adminSalt),
    },
    {
      id: 'usr-viewer',
      email: 'viewer@serviceops.local',
      name: 'Daniel Brooks',
      role: 'VIEWER',
      passwordSalt: viewerSalt,
      passwordHash: hashPassword('ViewerOps!2026', viewerSalt),
    },
  ];
}

export function createSeedProviders(nowMs: number = Date.now()): Provider[] {
  const isoAgo = (seconds: number) => new Date(nowMs - seconds * 1000).toISOString();

  return [
    {
      id: 'PRV-01',
      name: 'Marcus Vance',
      status: 'AVAILABLE',
      location: { lat: 37.7845, lng: -122.4088 },
      activeRequestId: null,
      lastLocationAt: isoAgo(3),
      sequence: 1,
    },
    {
      id: 'PRV-02',
      name: 'Priya Nair',
      status: 'EN_ROUTE',
      location: { lat: 37.7731, lng: -122.4242 },
      activeRequestId: 'REQ-1011',
      lastLocationAt: isoAgo(2),
      sequence: 1,
    },
    {
      id: 'PRV-03',
      name: 'Hannah Brooks',
      status: 'BUSY',
      location: { lat: 37.7524, lng: -122.4561 },
      activeRequestId: 'REQ-1012',
      lastLocationAt: isoAgo(5),
      sequence: 1,
    },
    {
      id: 'PRV-04',
      name: 'Daniel Ortiz',
      status: 'AVAILABLE',
      location: { lat: 37.7634, lng: -122.4166 },
      activeRequestId: null,
      lastLocationAt: isoAgo(4),
      sequence: 1,
    },
    {
      id: 'PRV-05',
      name: 'Liam Carter',
      status: 'EN_ROUTE',
      location: { lat: 37.7928, lng: -122.4449 },
      activeRequestId: 'REQ-1013',
      lastLocationAt: isoAgo(6),
      sequence: 1,
    },
    {
      id: 'PRV-06',
      name: 'Sofia Chen',
      status: 'OFFLINE',
      location: { lat: 37.7365, lng: -122.4721 },
      activeRequestId: null,
      lastLocationAt: isoAgo(45),
      sequence: 1,
    },
  ];
}

interface RequestSeedSpec {
  id: string;
  customerName: string;
  status: RequestStatus;
  providerIndex: number | null;
  pickup: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  createdMinsAgo: number;
  updatedMinsAgo: number;
  notes?: string;
  cancellationReason?: string;
  cancelledBy?: string;
}

const REQUEST_SPECS: RequestSeedSpec[] = [
  // 10 PENDING (REQ-1001..REQ-1010)
  {
    id: 'REQ-1001',
    customerName: 'Apex Medical Labs',
    status: 'PENDING',
    providerIndex: 0,
    pickup: { lat: 37.7892, lng: -122.4014 },
    destination: { lat: 37.7568, lng: -122.4312 },
    createdMinsAgo: 18,
    updatedMinsAgo: 3,
    notes: 'Temperature-sensitive specimen courier.',
  },
  {
    id: 'REQ-1002',
    customerName: 'Brightleaf Grocers',
    status: 'PENDING',
    providerIndex: null,
    pickup: { lat: 37.7422, lng: -122.4231 },
    destination: { lat: 37.7798, lng: -122.4512 },
    createdMinsAgo: 22,
    updatedMinsAgo: 5,
  },
  {
    id: 'REQ-1003',
    customerName: 'Pacific Legal Group',
    status: 'PENDING',
    providerIndex: null,
    pickup: { lat: 37.7938, lng: -122.3982 },
    destination: { lat: 37.7764, lng: -122.4188 },
    createdMinsAgo: 29,
    updatedMinsAgo: 8,
    notes: 'Courier must collect signed receipt at lobby.',
  },
  {
    id: 'REQ-1004',
    customerName: 'Golden Gate Optics',
    status: 'PENDING',
    providerIndex: 3,
    pickup: { lat: 37.7688, lng: -122.4671 },
    destination: { lat: 37.7854, lng: -122.4342 },
    createdMinsAgo: 34,
    updatedMinsAgo: 11,
  },
  {
    id: 'REQ-1005',
    customerName: 'Marina Pet Clinic',
    status: 'PENDING',
    providerIndex: null,
    pickup: { lat: 37.8012, lng: -122.4368 },
    destination: { lat: 37.7641, lng: -122.4422 },
    createdMinsAgo: 41,
    updatedMinsAgo: 14,
  },
  {
    id: 'REQ-1006',
    customerName: 'SoMa Hardware Supply',
    status: 'PENDING',
    providerIndex: null,
    pickup: { lat: 37.7755, lng: -122.4059 },
    destination: { lat: 37.7344, lng: -122.3965 },
    createdMinsAgo: 48,
    updatedMinsAgo: 19,
  },
  {
    id: 'REQ-1007',
    customerName: 'Redwood Pharmacy',
    status: 'PENDING',
    providerIndex: 0,
    pickup: { lat: 37.7521, lng: -122.4192 },
    destination: { lat: 37.7279, lng: -122.4488 },
    createdMinsAgo: 55,
    updatedMinsAgo: 21,
    notes: 'Priority afternoon medication drop.',
  },
  {
    id: 'REQ-1008',
    customerName: 'Embarcadero Florists',
    status: 'PENDING',
    providerIndex: null,
    pickup: { lat: 37.7966, lng: -122.3941 },
    destination: { lat: 37.7811, lng: -122.4264 },
    createdMinsAgo: 62,
    updatedMinsAgo: 26,
  },
  {
    id: 'REQ-1009',
    customerName: 'Sunset Coffee Roasters',
    status: 'PENDING',
    providerIndex: null,
    pickup: { lat: 37.7564, lng: -122.4812 },
    destination: { lat: 37.7728, lng: -122.4319 },
    createdMinsAgo: 70,
    updatedMinsAgo: 31,
  },
  {
    id: 'REQ-1010',
    customerName: 'Bayview Auto Parts',
    status: 'PENDING',
    providerIndex: 3,
    pickup: { lat: 37.7311, lng: -122.3924 },
    destination: { lat: 37.7625, lng: -122.4117 },
    createdMinsAgo: 79,
    updatedMinsAgo: 36,
  },

  // 9 ACCEPTED (REQ-1011..REQ-1019)
  {
    id: 'REQ-1011',
    customerName: 'Harbor Logistics',
    status: 'ACCEPTED',
    providerIndex: 1,
    pickup: { lat: 37.7749, lng: -122.4194 },
    destination: { lat: 37.7955, lng: -122.3937 },
    createdMinsAgo: 88,
    updatedMinsAgo: 2,
    notes: 'Loading dock B access code provided.',
  },
  {
    id: 'REQ-1012',
    customerName: 'Clearview Diagnostics',
    status: 'ACCEPTED',
    providerIndex: 2,
    pickup: { lat: 37.7524, lng: -122.4561 },
    destination: { lat: 37.7822, lng: -122.4148 },
    createdMinsAgo: 95,
    updatedMinsAgo: 4,
  },
  {
    id: 'REQ-1013',
    customerName: 'Presidio Architecture',
    status: 'ACCEPTED',
    providerIndex: 4,
    pickup: { lat: 37.7928, lng: -122.4449 },
    destination: { lat: 37.7876, lng: -122.4009 },
    createdMinsAgo: 102,
    updatedMinsAgo: 6,
  },
  {
    id: 'REQ-1014',
    customerName: 'Mission Fresh Market',
    status: 'ACCEPTED',
    providerIndex: 0,
    pickup: { lat: 37.7598, lng: -122.4214 },
    destination: { lat: 37.7412, lng: -122.4052 },
    createdMinsAgo: 110,
    updatedMinsAgo: 9,
  },
  {
    id: 'REQ-1015',
    customerName: 'Civic Engineering Co',
    status: 'ACCEPTED',
    providerIndex: 3,
    pickup: { lat: 37.7782, lng: -122.4161 },
    destination: { lat: 37.7642, lng: -122.4633 },
    createdMinsAgo: 121,
    updatedMinsAgo: 12,
  },
  {
    id: 'REQ-1016',
    customerName: 'North Beach Bakery',
    status: 'ACCEPTED',
    providerIndex: 1,
    pickup: { lat: 37.8004, lng: -122.4092 },
    destination: { lat: 37.7751, lng: -122.4328 },
    createdMinsAgo: 130,
    updatedMinsAgo: 15,
  },
  {
    id: 'REQ-1017',
    customerName: 'Summit Biotech',
    status: 'ACCEPTED',
    providerIndex: 2,
    pickup: { lat: 37.7675, lng: -122.3911 },
    destination: { lat: 37.7891, lng: -122.4281 },
    createdMinsAgo: 142,
    updatedMinsAgo: 17,
  },
  {
    id: 'REQ-1018',
    customerName: 'Twin Peaks Electronics',
    status: 'ACCEPTED',
    providerIndex: 4,
    pickup: { lat: 37.7518, lng: -122.4472 },
    destination: { lat: 37.7329, lng: -122.4694 },
    createdMinsAgo: 154,
    updatedMinsAgo: 20,
  },
  {
    id: 'REQ-1019',
    customerName: 'Noe Valley Veterinary',
    status: 'ACCEPTED',
    providerIndex: 0,
    pickup: { lat: 37.7501, lng: -122.4337 },
    destination: { lat: 37.7715, lng: -122.4521 },
    createdMinsAgo: 165,
    updatedMinsAgo: 24,
  },

  // 10 COMPLETED (REQ-1020..REQ-1029)
  {
    id: 'REQ-1020',
    customerName: 'Northstar Dental',
    status: 'COMPLETED',
    providerIndex: 3,
    pickup: { lat: 37.7512, lng: -122.4472 },
    destination: { lat: 37.7681, lng: -122.4105 },
    createdMinsAgo: 210,
    updatedMinsAgo: 42,
  },
  {
    id: 'REQ-1021',
    customerName: 'Union Square Apparel',
    status: 'COMPLETED',
    providerIndex: 0,
    pickup: { lat: 37.7879, lng: -122.4074 },
    destination: { lat: 37.7982, lng: -122.4312 },
    createdMinsAgo: 235,
    updatedMinsAgo: 58,
  },
  {
    id: 'REQ-1022',
    customerName: 'Bernal Heights Produce',
    status: 'COMPLETED',
    providerIndex: 1,
    pickup: { lat: 37.7418, lng: -122.4158 },
    destination: { lat: 37.7614, lng: -122.4292 },
    createdMinsAgo: 260,
    updatedMinsAgo: 74,
  },
  {
    id: 'REQ-1023',
    customerName: 'Financial District Print',
    status: 'COMPLETED',
    providerIndex: 2,
    pickup: { lat: 37.7916, lng: -122.3997 },
    destination: { lat: 37.7769, lng: -122.4038 },
    createdMinsAgo: 290,
    updatedMinsAgo: 95,
  },
  {
    id: 'REQ-1024',
    customerName: 'Dogpatch Freight',
    status: 'COMPLETED',
    providerIndex: 4,
    pickup: { lat: 37.7582, lng: -122.3886 },
    destination: { lat: 37.7429, lng: -122.4201 },
    createdMinsAgo: 320,
    updatedMinsAgo: 118,
  },
  {
    id: 'REQ-1025',
    customerName: 'Richmond Bookshop',
    status: 'COMPLETED',
    providerIndex: 3,
    pickup: { lat: 37.7805, lng: -122.4731 },
    destination: { lat: 37.7888, lng: -122.4426 },
    createdMinsAgo: 350,
    updatedMinsAgo: 140,
  },
  {
    id: 'REQ-1026',
    customerName: 'Hayes Valley Interiors',
    status: 'COMPLETED',
    providerIndex: 0,
    pickup: { lat: 37.7768, lng: -122.4241 },
    destination: { lat: 37.7904, lng: -122.4177 },
    createdMinsAgo: 385,
    updatedMinsAgo: 165,
  },
  {
    id: 'REQ-1027',
    customerName: 'Potrero Hill Labs',
    status: 'COMPLETED',
    providerIndex: 1,
    pickup: { lat: 37.7602, lng: -122.4013 },
    destination: { lat: 37.7721, lng: -122.4144 },
    createdMinsAgo: 420,
    updatedMinsAgo: 192,
  },
  {
    id: 'REQ-1028',
    customerName: 'West Portal Vision',
    status: 'COMPLETED',
    providerIndex: 5,
    pickup: { lat: 37.7405, lng: -122.4662 },
    destination: { lat: 37.7631, lng: -122.4551 },
    createdMinsAgo: 460,
    updatedMinsAgo: 220,
  },
  {
    id: 'REQ-1029',
    customerName: 'Castro Wellness Center',
    status: 'COMPLETED',
    providerIndex: 2,
    pickup: { lat: 37.7618, lng: -122.4351 },
    destination: { lat: 37.7484, lng: -122.4248 },
    createdMinsAgo: 500,
    updatedMinsAgo: 255,
  },

  // 7 CANCELLED (REQ-1030..REQ-1036)
  {
    id: 'REQ-1030',
    customerName: 'Civic Print Studio',
    status: 'CANCELLED',
    providerIndex: null,
    pickup: { lat: 37.7611, lng: -122.4648 },
    destination: { lat: 37.7815, lng: -122.4351 },
    createdMinsAgo: 195,
    updatedMinsAgo: 150,
    cancellationReason: 'Customer rescheduled pickup window.',
    cancelledBy: 'Elena Rostova',
  },
  {
    id: 'REQ-1031',
    customerName: 'Laurel Heights Bakery',
    status: 'CANCELLED',
    providerIndex: 5,
    pickup: { lat: 37.7862, lng: -122.4519 },
    destination: { lat: 37.7712, lng: -122.4276 },
    createdMinsAgo: 245,
    updatedMinsAgo: 205,
    cancellationReason: 'Order duplicated in intake queue.',
    cancelledBy: 'Elena Rostova',
  },
  {
    id: 'REQ-1032',
    customerName: 'Outer Sunset Surf',
    status: 'CANCELLED',
    providerIndex: null,
    pickup: { lat: 37.7591, lng: -122.4871 },
    destination: { lat: 37.7348, lng: -122.4612 },
    createdMinsAgo: 310,
    updatedMinsAgo: 270,
    cancellationReason: 'Recipient unavailable during delivery slot.',
    cancelledBy: 'Elena Rostova',
  },
  {
    id: 'REQ-1033',
    customerName: 'Stonestown Dental',
    status: 'CANCELLED',
    providerIndex: null,
    pickup: { lat: 37.7281, lng: -122.4765 },
    destination: { lat: 37.7519, lng: -122.4418 },
    createdMinsAgo: 365,
    updatedMinsAgo: 325,
    cancellationReason: 'Client switched to next-day courier.',
    cancelledBy: 'Elena Rostova',
  },
  {
    id: 'REQ-1034',
    customerName: 'Chinatown Herbal Co',
    status: 'CANCELLED',
    providerIndex: 4,
    pickup: { lat: 37.7941, lng: -122.4068 },
    destination: { lat: 37.7734, lng: -122.4119 },
    createdMinsAgo: 405,
    updatedMinsAgo: 370,
    cancellationReason: 'Pickup address correction required.',
    cancelledBy: 'Elena Rostova',
  },
  {
    id: 'REQ-1035',
    customerName: 'Glen Park Stationary',
    status: 'CANCELLED',
    providerIndex: null,
    pickup: { lat: 37.7341, lng: -122.4339 },
    destination: { lat: 37.7589, lng: -122.4142 },
    createdMinsAgo: 445,
    updatedMinsAgo: 410,
    cancellationReason: 'Customer cancelled prior to dispatch.',
    cancelledBy: 'Elena Rostova',
  },
  {
    id: 'REQ-1036',
    customerName: 'Inner Sunset Optical',
    status: 'CANCELLED',
    providerIndex: null,
    pickup: { lat: 37.7644, lng: -122.4659 },
    destination: { lat: 37.7824, lng: -122.4388 },
    createdMinsAgo: 520,
    updatedMinsAgo: 485,
    cancellationReason: 'Inventory unavailable for fulfillment.',
    cancelledBy: 'Elena Rostova',
  },
];

export function createSeedRequests(
  providers: Provider[],
  nowMs: number = Date.now(),
): ServiceRequest[] {
  const isoMinsAgo = (mins: number) => new Date(nowMs - mins * 60_000).toISOString();

  return REQUEST_SPECS.map((spec) => {
    const provider = spec.providerIndex !== null ? (providers[spec.providerIndex] ?? null) : null;
    return {
      id: spec.id,
      customerName: spec.customerName,
      assignedProviderId: provider?.id ?? null,
      assignedProviderName: provider?.name ?? null,
      status: spec.status,
      pickup: spec.pickup,
      destination: spec.destination,
      ...(spec.notes ? { notes: spec.notes } : {}),
      ...(spec.cancellationReason ? { cancellationReason: spec.cancellationReason } : {}),
      ...(spec.cancelledBy ? { cancelledBy: spec.cancelledBy } : {}),
      createdAt: isoMinsAgo(spec.createdMinsAgo),
      updatedAt: isoMinsAgo(spec.updatedMinsAgo),
      sequence: 1,
    };
  });
}
