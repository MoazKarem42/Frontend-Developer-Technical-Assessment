'use client';

import { LogOut, ChevronDown } from 'lucide-react';
import type { AuthUser } from '@/types';
import { getInitials } from '@/lib/format';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { RoleBadge } from '@/components/operations/status-indicators';

export interface UserMenuProps {
  user: AuthUser;
  onSignOut?: () => void;
  signingOut?: boolean;
}

export function UserMenu({ user, onSignOut, signingOut = false }: UserMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex h-9 items-center gap-2 rounded-md border border-transparent px-2 text-left transition-colors hover:border-border-default hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          aria-label={`Account menu for ${user.name}`}
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-caption font-semibold text-primary-subtle-fg border border-primary/20"
          >
            {getInitials(user.name)}
          </span>
          <span className="hidden min-w-0 flex-col leading-tight sm:flex">
            <span className="truncate text-body-sm font-medium text-fg">{user.name}</span>
            <span className="truncate text-caption text-fg-muted">{user.role === 'ADMIN' ? 'Admin' : 'Viewer'}</span>
          </span>
          <ChevronDown className="hidden h-3.5 w-3.5 text-fg-muted sm:block" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col gap-1.5">
            <div>
              <p className="text-body-sm font-semibold text-fg">{user.name}</p>
              <p className="truncate text-caption text-fg-muted">{user.email}</p>
            </div>
            <RoleBadge role={user.role} className="w-fit" />
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          destructive
          disabled={signingOut || !onSignOut}
          onSelect={() => onSignOut?.()}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
