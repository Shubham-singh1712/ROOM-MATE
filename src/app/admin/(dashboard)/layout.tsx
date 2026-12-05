import { Suspense, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { AdminMobileNav } from '@/components/admin/AdminMobileNav';
import { AdminNotificationBanner } from '@/components/admin/AdminNotificationBanner';
import { AdminProvider } from '@/components/admin/AdminProvider';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { SellerShopOnboarding } from '@/components/admin/SellerShopOnboarding';
import { getSellerOrders } from '@/lib/data/orders';
import { getProductsByShopId } from '@/lib/data/products';
import { getAuthenticatedSellerShop } from '@/lib/data/shops';

async function AdminAuthShell({ children }: { children: ReactNode }) {
  await connection();

  const { user, shop, source, error } = await getAuthenticatedSellerShop();

  if (source !== 'supabase' || !user) {
    redirect('/admin/login');
  }

  if (source === 'supabase' && !shop) {
    return (
      <SellerShopOnboarding
        userEmail={user?.email ?? null}
        initialError={error}
      />
    );
  }

  const activeShop = shop!;
  const [productsResult, ordersResult] = await Promise.all([
    getProductsByShopId(activeShop.id),
    getSellerOrders(activeShop.id),
  ]);

  return (
    <AdminProvider
      key={`${activeShop.id}:${activeShop.updatedAt ?? ''}:${productsResult.data.length}:${ordersResult.data.length}`}
      initialShop={activeShop}
      initialProducts={productsResult.data}
      initialOrders={ordersResult.data}
      userEmail={user?.email ?? null}
      source={source}
    >
      <div className="flex min-h-screen flex-col bg-background text-foreground lg:flex-row">
        <AdminSidebar />
        <div className="flex flex-1 flex-col min-w-0">
          <AdminMobileNav />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-8">
            <AdminNotificationBanner />
            {children}
          </main>
        </div>
      </div>
    </AdminProvider>
  );
}

export default function AdminDashboardLayout({
  children,
}: LayoutProps<'/admin'>) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted">
          Verifying seller session...
        </div>
      }
    >
      <AdminAuthShell>{children}</AdminAuthShell>
    </Suspense>
  );
}
