'use client';

import * as React from 'react';
import Link from 'next/link';
import { Radio } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DialogDescription, DialogTitle, Sheet, SheetContent } from '@/components/ui/dialog';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: number | string;
  active?: boolean;
}

export interface SidebarNavProps {
  items: NavItem[];
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  brandTitle?: string;
  brandSubtitle?: string;
  footer?: React.ReactNode;
}

function SidebarContent({
  items,
  brandTitle = 'ServiceOps',
  brandSubtitle = 'Operations Console',
  footer,
  onNavigate,
}: {
  items: NavItem[];
  brandTitle?: string;
  brandSubtitle?: string;
  footer?: React.ReactNode;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex h-header shrink-0 items-center gap-2.5 border-b border-border-default px-4">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-xs"
        >
          <Radio className="h-4 w-4" />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-card-title text-fg">{brandTitle}</p>
          <p className="truncate text-caption text-fg-muted">{brandSubtitle}</p>
        </div>
      </div>

      <nav aria-label="Primary navigation" className="ops-scrollbar flex-1 space-y-1 overflow-y-auto p-3">
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            onClick={onNavigate}
            className={cn(
              'flex items-center justify-between gap-2 rounded-md px-3 py-2 text-body-sm font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
              item.active
                ? 'bg-primary-subtle text-primary-subtle-fg'
                : 'text-fg-secondary hover:bg-surface-subtle hover:text-fg',
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="shrink-0" aria-hidden="true">
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </span>
            {item.badge !== undefined && (
              <span
                className={cn(
                  'shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums',
                  item.active
                    ? 'bg-primary/15 text-primary-subtle-fg'
                    : 'bg-surface-subtle text-fg-muted',
                )}
              >
                {item.badge}
              </span>
            )}
          </Link>
        ))}
      </nav>

      {footer && (
        <div className="shrink-0 border-t border-border-subtle p-3 text-caption text-fg-muted">
          {footer}
        </div>
      )}
    </div>
  );
}

export function SidebarNav({
  items,
  mobileOpen,
  onMobileOpenChange,
  brandTitle,
  brandSubtitle,
  footer,
}: SidebarNavProps) {
  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-sidebar lg:flex-col lg:border-r lg:border-border-default">
        <SidebarContent
          items={items}
          brandTitle={brandTitle}
          brandSubtitle={brandSubtitle}
          footer={footer}
        />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent side="left" size="sm" className="w-[260px] p-0 lg:hidden">
          <DialogTitle className="sr-only">Primary navigation</DialogTitle>
          <DialogDescription className="sr-only">
            Navigate between dashboard views
          </DialogDescription>
          <SidebarContent
            items={items}
            brandTitle={brandTitle}
            brandSubtitle={brandSubtitle}
            footer={footer}
            onNavigate={() => onMobileOpenChange(false)}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
