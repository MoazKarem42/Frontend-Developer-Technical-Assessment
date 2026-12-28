import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthCardLayout } from '@/components/operations';
import { Skeleton } from '@/components/ui';
import { AuthProvider, LoginForm } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Sign In — ServiceOps Console',
  description: 'Authenticate to access the ServiceOps Request Operations Dashboard.',
};

function LoginCardFallback() {
  return (
    <AuthCardLayout>
      <div className="space-y-4">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </AuthCardLayout>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-canvas px-4 py-12">
      <AuthProvider>
        <Suspense fallback={<LoginCardFallback />}>
          <LoginForm />
        </Suspense>
      </AuthProvider>
    </main>
  );
}
