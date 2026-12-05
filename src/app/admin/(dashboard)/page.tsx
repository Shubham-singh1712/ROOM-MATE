'use client';

import Link from 'next/link';
import { ArrowRight, ClipboardList, Package, Settings } from 'lucide-react';
import { useAdminShop } from '@/components/admin/AdminProvider';
import { RecentOrdersTable } from '@/components/admin/RecentOrdersTable';
import { ShopStatusControl } from '@/components/admin/ShopStatusControl';
import { StatsGrid } from '@/components/admin/StatsGrid';
import { SampleDataNotice } from '@/components/shared/SampleDataNotice';
import { Card } from '@/components/ui/Card';

const QUICK_ENTRY_POINTS = [
  {
    title: 'Product Management',
    description:
      'Toggle item availability, add new products, edit prices, and upload images.',
    href: '/admin/products',
    icon: Package,
    cta: 'Open Products',
  },
  {
    title: 'Order Management',
    description:
      'Accept incoming hostel orders, mark items packed, and update delivery status.',
    href: '/admin/orders',
    icon: ClipboardList,
    cta: 'Open Orders',
  },
  {
    title: 'Store Settings',
    description:
      'Update night store timings, hostel room location, and live announcements.',
    href: '/admin/settings',
    icon: Settings,
    cta: 'Open Settings',
  },
];

export default function AdminOverviewPage() {
  const { source, actionError, clearActionError } = useAdminShop();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Seller Dashboard
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage store availability, hostel catalog, and incoming night orders.
        </p>
      </div>

      {source === 'sample' ? (
        <SampleDataNotice
          label="Seller Dashboard — Sample Mode"
          description="Supabase environment variables are blank in .env.local. Configure your project keys to persist changes to PostgreSQL."
        />
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={clearActionError}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <ShopStatusControl />

      <StatsGrid />

      <div className="grid gap-4 md:grid-cols-3">
        {QUICK_ENTRY_POINTS.map((entry) => {
          const Icon = entry.icon;
          return (
            <Link key={entry.href} href={entry.href} className="group block">
              <Card className="flex h-full flex-col justify-between p-5 transition-colors group-hover:border-accent/50">
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1b1b1b] text-accent">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h2 className="mt-4 text-base font-semibold text-foreground group-hover:text-accent transition-colors">
                    {entry.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {entry.description}
                  </p>
                </div>

                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                  {entry.cta}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Card>
            </Link>
          );
        })}
      </div>

      <RecentOrdersTable />
    </div>
  );
}
