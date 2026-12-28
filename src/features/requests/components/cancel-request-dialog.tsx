'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ServiceRequest } from '@/types';
import { ApiError } from '@/lib/api-client';
import { cancelRequestSchema, type CancelRequestInput } from '@/lib/validation';
import { ConfirmDialog, FormField, Textarea } from '@/components/ui';
import { useCancelRequest } from '../hooks/use-cancel-request';

export interface CancelRequestDialogProps {
  request: ServiceRequest;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancelled?: () => void;
}

export function CancelRequestDialog({
  request,
  open,
  onOpenChange,
  onCancelled,
}: CancelRequestDialogProps) {
  const cancelMutation = useCancelRequest();
  const { reset: resetCancelMutation, mutateAsync: cancelMutateAsync, isPending: isCancelling } =
    cancelMutation;
  const [serverError, setServerError] = React.useState<string | null>(null);
  const submittingRef = React.useRef(false);

  const form = useForm<CancelRequestInput>({
    resolver: zodResolver(cancelRequestSchema),
    defaultValues: { reason: '' },
  });
  const { reset: resetForm, handleSubmit, register, watch, formState } = form;

  const reasonValue = watch('reason') ?? '';

  React.useEffect(() => {
    if (open) {
      submittingRef.current = false;
      resetForm({ reason: '' });
      setServerError(null);
      resetCancelMutation();
    }
  }, [open, request.id, resetForm, resetCancelMutation]);

  const submitCancellation = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await cancelMutateAsync({
        id: request.id,
        reason: values.reason,
      });
      onOpenChange(false);
      onCancelled?.();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to cancel request. Please try again.';
      setServerError(message);
    }
  });

  const handleConfirm = () => {
    // Guard synchronously before RHF's async zodResolver validation runs.
    if (submittingRef.current || isCancelling) return;
    submittingRef.current = true;
    void Promise.resolve(submitCancellation()).finally(() => {
      submittingRef.current = false;
    });
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isCancelling || submittingRef.current) return;
        onOpenChange(nextOpen);
      }}
      title={`Cancel request ${request.id}?`}
      description={`This will immediately mark ${request.customerName}'s pending request as Cancelled and release any assigned provider.`}
      confirmLabel="Confirm cancellation"
      cancelLabel="Keep pending"
      intent="destructive"
      loading={isCancelling}
      loadingLabel="Cancelling..."
      disabled={isCancelling}
      error={serverError}
      onConfirm={handleConfirm}
    >
      <FormField
        id={`cancel-reason-${request.id}`}
        label="Cancellation reason (optional)"
        hint={`${reasonValue.length}/240 characters`}
        error={formState.errors.reason?.message}
      >
        <Textarea
          placeholder="Optional note for the operations log (e.g. customer requested abort)..."
          maxLength={240}
          disabled={isCancelling}
          {...register('reason')}
        />
      </FormField>
    </ConfirmDialog>
  );
}
