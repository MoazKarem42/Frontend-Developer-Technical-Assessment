'use client';

import * as React from 'react';
import type { AuthUser } from '@/types';
import { AppHeader } from './app-header';
import { SidebarNav, type NavItem } from './sidebar-nav';

export interface AppShellProps {
  title: string;
  subtitle?: string;
  navItems: NavItem[];
  sidebarFooter?: React.ReactNode;
  connectionSlot?: React.ReactNode;
  headerActions?: React.ReactNode;
  user?: AuthUser;
  onSignOut?: () => void;
  signingOut?: boolean;
  children: React.ReactNode;
}

export function AppShell({
  title,
  subtitle,
  navItems,
  sidebarFooter,
  connectionSlot,
  headerActions,
  user,
  onSignOut,
  signingOut,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <SidebarNav
        items={navItems}
        mobileOpen={mobileMenuOpen}
        onMobileOpenChange={setMobileMenuOpen}
        footer={sidebarFooter}
      />

      <div className="flex min-h-screen flex-col lg:pl-sidebar">
        <AppHeader
          title={title}
          subtitle={subtitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          connectionSlot={connectionSlot}
          actionsSlot={headerActions}
          user={user}
          onSignOut={onSignOut}
          signingOut={signingOut}
        />

        <main className="mx-auto w-full max-w-content flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
