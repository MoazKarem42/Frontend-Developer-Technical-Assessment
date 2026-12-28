'use client';

import * as React from 'react';
import { LayoutDashboard } from 'lucide-react';
import type { ConnectionStatus, ServiceRequest } from '@/types';
import { AuthGuard, useAuth, useLogout } from '@/features/auth';
import { LiveOpsPanel } from '@/features/live-ops';
import { AppShell } from '@/components/layout';
import { ConnectionStatusBadge } from '@/components/operations';
import { RequestsWorkspace } from './requests-workspace';

const NAV_ITEMS = [
  {
    id: 'operations',
    label: 'Operations',
    href: '/',
    icon: <LayoutDashboard className="h-4 w-4" />,
    active: true,
  },
];

function DashboardContent() {
  const { user } = useAuth();
  const logoutMutation = useLogout();
  const [selectedRequest, setSelectedRequest] = React.useState<ServiceRequest | null>(null);
  const [connectionStatus, setConnectionStatus] = React.useState<ConnectionStatus>('reconnecting');

  return (
    <AppShell
      title="Operations Dashboard"
      subtitle="Monitor service requests, dispatch status, and live provider coordinates"
      navItems={NAV_ITEMS}
      sidebarFooter="FE-ASMT-001 · ServiceOps Console"
      connectionSlot={<ConnectionStatusBadge status={connectionStatus} compact />}
      user={user ?? undefined}
      onSignOut={() => logoutMutation.mutate()}
      signingOut={logoutMutation.isPending}
    >
      <div className="space-y-5">
        <RequestsWorkspace onSelectRequest={setSelectedRequest} />
        <LiveOpsPanel
          selectedRequest={selectedRequest}
          onConnectionStatusChange={setConnectionStatus}
        />
      </div>
    </AppShell>
  );
}

export function DashboardShell() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
