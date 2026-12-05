'use client';

import {
  ClipboardList,
  Clock,
  IndianRupee,
  PackageCheck,
} from 'lucide-react';
import { useAdminShop } from '@/components/admin/AdminProvider';
import { Card } from '@/components/ui/Card';
import { SAMPLE_DASHBOARD_STATS } from '@/lib/data/sample-data';
import { formatInr } from '@/lib/utils/format';
import { computeDashboardStats } from '@/lib/utils/stats';

export function StatsGrid() {
  const { products, orders, source } = useAdminShop();

  const computed =
    source === 'sample'
      ? {
          ...SAMPLE_DASHBOARD_STATS,
          pendingOrdersCount: orders.filter(
            (o) =>
              o.status === 'pending' ||
              o.status === 'accepted' ||
              o.status === 'preparing'
          ).length,
          availableProductsCount: products.filter((p) => p.isAvailable).length,
          totalProductsCount: products.length,
        }
      : computeDashboardStats(orders, products);

  const stats = [
    {
      label: "Today's Orders",
      value: String(computed.todayOrdersCount),
      hint: source === 'sample' ? 'Sample nightly volume' : 'Live today count',
      icon: ClipboardList,
    },
    {
      label: "Today's Revenue",
      value: formatInr(computed.todayRevenueInr),
      hint: source === 'sample' ? 'Sample gross sales' : 'Cash at pickup',
      icon: IndianRupee,
    },
    {
      label: 'Active Queue',
      value: String(computed.pendingOrdersCount),
      hint: 'Orders needing action',
      icon: Clock,
    },
    {
      label: 'In-Stock Items',
      value: `${computed.availableProductsCount}/${computed.totalProductsCount}`,
      hint: 'Catalog availability',
      icon: PackageCheck,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.label} className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-muted">
                {stat.label}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1b1b1b] text-accent">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-foreground tabular-nums">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-muted">{stat.hint}</p>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
