'use client';

import {
  AlertCircle,
  ClipboardList,
  Clock,
  PackageCheck,
} from 'lucide-react';
import { useAdminShop } from '@/components/admin/AdminProvider';
import { Card } from '@/components/ui/Card';
import { isProductOrderable } from '@/lib/orders/workflow';
import { formatInr } from '@/lib/utils/format';
import { computeDashboardStats } from '@/lib/utils/stats';

export function StatsGrid() {
  const { products, orders } = useAdminShop();

  const computed = computeDashboardStats(orders, products);
  const availableCount = products.filter((p) => isProductOrderable(p)).length;
  const soldOutCount = products.length - availableCount;
  const pendingApprovalCount = orders.filter((o) => o.status === 'pending').length;

  const stats = [
    {
      label: 'Available Products',
      value: String(availableCount),
      hint: `${products.length} total catalog items`,
      icon: PackageCheck,
      valueTone: 'text-emerald-300',
    },
    {
      label: 'Sold-Out Products',
      value: String(soldOutCount),
      hint: soldOutCount > 0 ? 'Needs restock or update' : 'All items in stock',
      icon: AlertCircle,
      valueTone: soldOutCount > 0 ? 'text-red-300' : 'text-foreground',
    },
    {
      label: 'Pending Orders',
      value: String(pendingApprovalCount),
      hint:
        pendingApprovalCount > 0
          ? 'Awaiting your acceptance'
          : `${computed.pendingOrdersCount} active in queue`,
      icon: Clock,
      valueTone: pendingApprovalCount > 0 ? 'text-accent' : 'text-foreground',
    },
    {
      label: "Today's Orders",
      value: String(computed.todayOrdersCount),
      hint: `Today sales: ${formatInr(computed.todayRevenueInr)}`,
      icon: ClipboardList,
      valueTone: 'text-foreground',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.label} className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-muted">
                {stat.label}
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-accent">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p
                className={`font-mono text-2xl font-bold tabular-nums ${stat.valueTone}`}
              >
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
