'use client';

import * as React from 'react';
import { FileText } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { ApiError } from '@/lib/api-client';
import {
  DetailPanelSkeleton,
  ErrorState,
  Sheet,
  SheetContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import {
  AdminActionBar,
  CoordinateRouteSummary,
  ReadOnlyPermissionNotice,
  RequestDetailHeader,
  RequestMetadataGrid,
} from '@/components/operations';
import { useRequestDetail } from '../hooks/use-request-detail';
import { CancelRequestDialog } from './cancel-request-dialog';

export interface RequestDetailSheetProps {
  requestId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RequestDetailSheet({
  requestId,
  open,
  onOpenChange,
}: RequestDetailSheetProps) {
  const { isAdmin } = useAuth();
  const detailQuery = useRequestDetail(open ? requestId : null);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const sheetContentRef = React.useRef<HTMLDivElement | null>(null);
  const focusTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    if (!open) {
      setCancelOpen(false);
    }
  }, [open]);

  React.useEffect(() => {
    return () => {
      if (focusTimerRef.current !== null) {
        clearTimeout(focusTimerRef.current);
      }
    };
  }, []);

  const handleCancelled = React.useCallback(() => {
    if (focusTimerRef.current !== null) {
      clearTimeout(focusTimerRef.current);
    }
    focusTimerRef.current = setTimeout(() => {
      focusTimerRef.current = null;
      const closeButton = sheetContentRef.current?.querySelector<HTMLButtonElement>(
        'button[aria-label="Close panel"]',
      );
      if (closeButton) {
        closeButton.focus();
      } else {
        sheetContentRef.current?.focus();
      }
    }, 0);
  }, []);

  const request = detailQuery.data?.item ?? null;
  const errorMessage = detailQuery.error
    ? detailQuery.error instanceof ApiError
      ? detailQuery.error.message
      : detailQuery.error.message || 'Failed to load request details.'
    : null;

  const canCancel = Boolean(isAdmin && request && request.status === 'PENDING');

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          ref={sheetContentRef}
          side="right"
          size="md"
          className="flex flex-col gap-0 p-0"
        >
          <DialogTitle className="sr-only">
            {requestId ? `Service request ${requestId} details` : 'Service request details'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Inspect customer, provider, coordinate route, and status history for this request.
          </DialogDescription>

          <div className="ops-scrollbar flex-1 overflow-y-auto p-5">
            {detailQuery.isLoading && <DetailPanelSkeleton />}

            {!detailQuery.isLoading && errorMessage && (
              <div className="pt-8">
                <ErrorState
                  title="Unable to load request details"
                  message={errorMessage}
                  onRetry={() => {
                    void detailQuery.refetch();
                  }}
                  retrying={detailQuery.isFetching}
                />
              </div>
            )}

            {!detailQuery.isLoading && !errorMessage && request && (
              <div className="space-y-4">
                <RequestDetailHeader request={request} />
                <RequestMetadataGrid request={request} />
                <CoordinateRouteSummary request={request} />

                {request.notes && (
                  <div className="rounded-md border border-border-default bg-surface p-3.5">
                    <h3 className="mb-1.5 flex items-center gap-1.5 text-label font-semibold text-fg">
                      <FileText className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
                      <span>Dispatch Notes</span>
                    </h3>
                    <p className="text-body-sm text-fg-secondary">{request.notes}</p>
                  </div>
                )}

                {request.status === 'CANCELLED' &&
                  (request.cancellationReason || request.cancelledBy) && (
                    <div className="rounded-md border border-status-cancelled-border bg-status-cancelled-bg/70 p-3.5">
                      <h3 className="text-label font-semibold text-status-cancelled-fg">
                        Cancellation Details
                      </h3>
                      {request.cancelledBy && (
                        <p className="mt-1 text-caption text-status-cancelled-fg/90">
                          Cancelled by <strong className="font-semibold">{request.cancelledBy}</strong>
                        </p>
                      )}
                      {request.cancellationReason && (
                        <p className="mt-1.5 text-body-sm text-status-cancelled-fg">
                          {request.cancellationReason}
                        </p>
                      )}
                    </div>
                  )}
              </div>
            )}
          </div>

          {!detailQuery.isLoading && !errorMessage && request && (
            <div className="shrink-0 bg-surface px-5 pb-5">
              {isAdmin ? (
                <AdminActionBar
                  canCancel={canCancel}
                  onCancelClick={canCancel ? () => setCancelOpen(true) : undefined}
                  disabledReason={
                    request.status === 'PENDING'
                      ? undefined
                      : `Cannot cancel a ${request.status.toLowerCase()} request.`
                  }
                />
              ) : (
                <div className="border-t border-border-subtle pt-4">
                  <ReadOnlyPermissionNotice />
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {request && (
        <CancelRequestDialog
          request={request}
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          onCancelled={handleCancelled}
        />
      )}
    </>
  );
}
