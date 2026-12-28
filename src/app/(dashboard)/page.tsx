import { Suspense } from 'react';
import { DashboardShell } from '@/features/requests';
import { DetailPanelSkeleton, StatCardSkeleton, TableSkeleton } from '@/components/ui';

function DashboardFallback() {
  return (
    <div className="min-h-screen bg-canvas p-6">
      <div className="mx-auto max-w-content space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
        <div className="rounded-lg border border-border-default bg-surface p-4">
          <TableSkeleton rows={6} columns={6} />
        </div>
        <div className="rounded-lg border border-border-default bg-surface p-4">
          <DetailPanelSkeleton />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardShell />
    </Suspense>
  );
}
