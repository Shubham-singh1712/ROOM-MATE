import { Suspense, type ReactNode } from 'react';
import { connection } from 'next/server';
import { MobileBottomNav } from '@/components/storefront/MobileBottomNav';
import { StorefrontFooter } from '@/components/storefront/StorefrontFooter';
import { StorefrontHeader } from '@/components/storefront/StorefrontHeader';
import { StorefrontProvider } from '@/components/storefront/StorefrontProvider';
import { getAvailableProductsForShops } from '@/lib/data/products';
import { getActivePublicShops } from '@/lib/data/shops';

async function StorefrontDataShell({ children }: { children: ReactNode }) {
  await connection();

  const shopsResult = await getActivePublicShops();
  const shops = shopsResult.data;
  const shopIds = shops.map((s) => s.id);

  const productsResult =
    shopIds.length > 0
      ? await getAvailableProductsForShops(shopIds)
      : { data: [], source: shopsResult.source, error: shopsResult.error };

  const combinedError = shopsResult.error ?? productsResult.error ?? null;
  const stateKey = `${shopsResult.source}:${shops.map((s) => `${s.id}-${s.updatedAt ?? ''}`).join(',')}:${productsResult.data.length}:${combinedError ?? ''}`;

  return (
    <StorefrontProvider
      key={stateKey}
      initialShops={shops}
      initialProducts={productsResult.data}
      source={shopsResult.source}
      initialError={combinedError}
    >
      <div className="theme-storefront flex min-h-screen flex-col bg-background text-foreground">
        <StorefrontHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
        <StorefrontFooter />
        <MobileBottomNav />
      </div>
    </StorefrontProvider>
  );
}

export default function StorefrontLayout({ children }: LayoutProps<'/'>) {
  return (
    <Suspense
      fallback={
        <div className="theme-storefront flex min-h-screen flex-col bg-background text-foreground">
          <header className="h-16 border-b border-border-subtle bg-background" />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
            <div className="h-56 animate-pulse rounded-3xl border border-border-subtle bg-card" />
          </main>
        </div>
      }
    >
      <StorefrontDataShell>{children}</StorefrontDataShell>
    </Suspense>
  );
}
