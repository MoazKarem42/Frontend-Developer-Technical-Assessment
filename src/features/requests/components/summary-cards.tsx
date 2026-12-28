'use client';

import { Ban, CheckCircle2, Clock, Truck } from 'lucide-react';
import type { RequestStatus, RequestSummaryCounts } from '@/types';
import { StatCard, StatCardSkeleton, type StatCardTone } from '@/components/ui';

interface SummaryCardConfig {
  status: RequestStatus;
  label: string;
  tone: StatCardTone;
  subtitle: string;
  countKey: keyof Pick<RequestSummaryCounts, 'pending' | 'accepted' | 'completed' | 'cancelled'>;
  icon: React.ReactNode;
}

const SUMMARY_CARDS: SummaryCardConfig[] = [
  {
    status: 'PENDING',
    label: 'Pending',
    tone: 'pending',
    subtitle: 'Awaiting dispatch or cancel',
    countKey: 'pending',
    icon: <Clock className="h-4 w-4" />,
  },
  {
    status: 'ACCEPTED',
    label: 'Accepted',
    tone: 'accepted',
    subtitle: 'In progress with provider',
    countKey: 'accepted',
    icon: <Truck className="h-4 w-4" />,
  },
  {
    status: 'COMPLETED',
    label: 'Completed',
    tone: 'completed',
    subtitle: 'Fulfilled requests',
    countKey: 'completed',
    icon: <CheckCircle2 className="h-4 w-4" />,
  },
  {
    status: 'CANCELLED',
    label: 'Cancelled',
    tone: 'cancelled',
    subtitle: 'Stopped by operations',
    countKey: 'cancelled',
    icon: <Ban className="h-4 w-4" />,
  },
];

export interface SummaryCardsProps {
  summary?: RequestSummaryCounts;
  activeStatus: RequestStatus | 'ALL';
  loading?: boolean;
  onSelectStatus: (status: RequestStatus | 'ALL') => void;
}

export function SummaryCards({
  summary,
  activeStatus,
  loading = false,
  onSelectStatus,
}: SummaryCardsProps) {
  if (loading && !summary) {
    return (
      <section aria-label="Request summary counts" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {SUMMARY_CARDS.map((card) => (
          <StatCardSkeleton key={card.status} />
        ))}
      </section>
    );
  }

  return (
    <section aria-label="Request summary counts" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {SUMMARY_CARDS.map((card) => {
        const isActive = activeStatus === card.status;
        return (
          <StatCard
            key={card.status}
            label={card.label}
            value={summary ? summary[card.countKey] : 0}
            subtitle={isActive ? 'Filtered · click to clear' : card.subtitle}
            tone={card.tone}
            icon={card.icon}
            active={isActive}
            onClick={() => onSelectStatus(isActive ? 'ALL' : card.status)}
          />
        );
      })}
    </section>
  );
}
