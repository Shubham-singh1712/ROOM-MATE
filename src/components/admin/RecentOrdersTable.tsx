'use client';

import Link from 'next/link';
import { ArrowRight, ClipboardList } from 'lucide-react';
import { useAdminShop } from '@/components/admin/AdminProvider';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ORDER_STATUS_META } from '@/config/site';
import { formatInr, formatTimeShort } from '@/lib/utils/format';

export function RecentOrdersTable() {
  const { orders, source } = useAdminShop();
  const recentOrders = orders.slice(0, 5);

  if (recentOrders.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
        title="No incoming orders yet"
        description="New customer orders placed at checkout will appear here in real time."
      />
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Recent Incoming Orders
          </h2>
          <p className="text-xs text-muted">
            {source === 'sample'
              ? 'Sample hostel orders for dashboard preview'
              : 'Live orders for your store'}
          </p>
        </div>

        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
        >
          Manage All
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="divide-y divide-border-subtle">
        {recentOrders.map((order) => {
          const statusMeta = ORDER_STATUS_META[order.status];
          const itemSummary = order.items
            .map((item) => `${item.productName} ×${item.quantity}`)
            .join(', ');

          return (
            <div
              key={order.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-white/[0.02] transition-colors"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-foreground">
                    {order.orderNumber}
                  </span>
                  <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                  <Badge
                    tone={
                      order.deliveryMethod === 'room_delivery'
                        ? 'accent'
                        : 'neutral'
                    }
                  >
                    {order.deliveryMethod === 'room_delivery'
                      ? 'ROOM DELIVERY'
                      : 'SELF PICKUP'}
                  </Badge>
                  <span className="text-xs text-muted">
                    {formatTimeShort(order.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-foreground">
                  {order.customerName} •{' '}
                  {order.deliveryMethod === 'room_delivery' ? (
                    <span className="text-accent">
                      {order.hostelBlock ? `${order.hostelBlock} • ` : ''}
                      {order.roomNumber ? `Room ${order.roomNumber}` : 'Room Delivery'}
                    </span>
                  ) : (
                    <span className="text-muted">
                      {order.roomNumber ? `Room ${order.roomNumber} • ` : ''}
                      Self Pickup
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-muted">{itemSummary}</p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <span className="font-mono text-sm font-bold text-accent tabular-nums">
                  {formatInr(order.totalAmountInr)}
                </span>
                {order.trackingToken ? (
                  <Link
                    href={`/track/${order.trackingToken}`}
                    className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:border-accent/50 transition-colors"
                  >
                    Track Link
                  </Link>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
