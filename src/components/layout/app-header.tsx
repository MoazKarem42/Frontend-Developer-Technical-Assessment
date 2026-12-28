'use client';

import * as React from 'react';
import { Menu } from 'lucide-react';
import type { AuthUser } from '@/types';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';

export interface AppHeaderProps {
  title: string;
  subtitle?: string;
  onOpenMobileMenu?: () => void;
  connectionSlot?: React.ReactNode;
  actionsSlot?: React.ReactNode;
  user?: AuthUser;
  onSignOut?: () => void;
  signingOut?: boolean;
}

export function AppHeader({
  title,
  subtitle,
  onOpenMobileMenu,
  connectionSlot,
  actionsSlot,
  user,
  onSignOut,
  signingOut,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex h-header w-full items-center justify-between gap-3 border-b border-border-default bg-surface/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-surface/85 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        {onOpenMobileMenu && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden shrink-0"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </Button>
        )}
        <div className="min-w-0 leading-tight">
          <h1 className="truncate text-section-title text-fg sm:text-page-title">{title}</h1>
          {subtitle && (
            <p className="hidden truncate text-caption text-fg-muted sm:block">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {connectionSlot}
        {actionsSlot}
        <ThemeToggle />
        {user && <UserMenu user={user} onSignOut={onSignOut} signingOut={signingOut} />}
      </div>
    </header>
  );
}
