'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Banknote,
  Check,
  ChefHat,
  ClipboardList,
  PackageCheck,
  Phone,
  RefreshCw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useAdminShop } from '@/components/admin/AdminProvider';
import { SampleDataNotice } from '@/components/shared/SampleDataNotice';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ORDER_STATUS_META } from '@/config/site';
import { formatInr, formatTimeShort } from '@/lib/utils/format';
import type { OrderStatus } from '@/types';

type OrderTabKey =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'rejected_cancelled';

const ORDER_TABS: Array<{
  key: OrderTabKey;
  label: string;
  statuses: OrderStatus[];
  emptyTitle: string;
  emptyDescription: string;
}> = [
  {
    key: 'pending',
    label: 'New Orders',
    statuses: ['pending'],
    emptyTitle: 'No new pending orders',
    emptyDescription:
      'Incoming student orders will appear here in real time with an alert.',
  },
  {
    key: 'accepted',
    label: 'Accepted',
    statuses: ['accepted'],
    emptyTitle: 'No accepted orders',
    emptyDescription:
      'Orders you accept will appear here until you start preparing or mark them ready.',
  },
  {
    key: 'preparing',
    label: 'Preparing',
    statuses: ['preparing'],
    emptyTitle: 'Nothing currently preparing',
    emptyDescription:
      'Orders currently being packed or heated appear here.',
  },
  {
    key: 'ready',
    label: 'Ready for Pickup',
    statuses: ['ready'],
    emptyTitle: 'No orders waiting for pickup',
    emptyDescription:
      'Mark an order ready when the student can visit your room to collect and pay cash.',
  },
  {
    key: 'completed',
    label: 'Completed',
    statuses: ['completed'],
    emptyTitle: 'No completed orders yet',
    emptyDescription:
      'Finished cash-at-pickup orders are archived here.',
  },
  {
    key: 'rejected_cancelled',
    label: 'Rejected / Cancelled',
    statuses: ['rejected', 'cancelled'],
    emptyTitle: 'No rejected or cancelled orders',
    emptyDescription: 'Declined or cancelled orders appear here.',
  },
];

function AdminOrdersContent() {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get('tab') as OrderTabKey | null;
  const validInitialTab = ORDER_TABS.some((t) => t.key === initialTabParam)
    ? initialTabParam!
    : 'pending';

  const {
    orders,
    source,
    isMutating,
    isMuted,
    realtimeState,
    actionError,
    clearActionError,
    toggleMute,
    updateOrderStatus,
    refreshOrders,
  } = useAdminShop();

  const [activeTab, setActiveTab] = useState<OrderTabKey>(validInitialTab);
  const [confirmRejectId, setConfirmRejectId] = useState<string | null>(null);

  const tabCounts = useMemo(() => {
    const counts = new Map<OrderTabKey, number>();
    ORDER_TABS.forEach((tab) => {
      counts.set(
        tab.key,
        orders.filter((o) => tab.statuses.includes(o.status)).length
      );
    });
    return counts;
  }, [orders]);

  const currentTabConfig =
    ORDER_TABS.find((t) => t.key === activeTab) ?? ORDER_TABS[0];

  const visibleOrders = useMemo(
    () =>
      orders.filter((order) =>
        currentTabConfig.statuses.includes(order.status)
      ),
    [orders, currentTabConfig]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Order Management
          </h1>
          <p className="mt-1 text-sm text-muted">
            Accept incoming orders, progress preparation, and confirm cash at
            pickup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {source === 'supabase' ? (
            <Badge
              tone={realtimeState === 'live' ? 'success' : 'warning'}
            >
              {realtimeState === 'live' ? 'Realtime Live' : 'Reconnecting'}
            </Badge>
          ) : null}

          <Button
            variant="secondary"
            size="sm"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute order chime' : 'Mute order chime'}
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            )}
            <span>{isMuted ? 'Muted' : 'Sound On'}</span>
          </Button>

          {source === 'supabase' ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshOrders()}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          ) : null}
        </div>
      </div>

      {source === 'sample' ? (
        <SampleDataNotice
          label="Order Queue — Sample Mode"
          description="Configure Supabase in .env.local to receive real guest orders, atomic transitions, and Realtime notifications."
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

      <div
        role="tablist"
        aria-label="Order status tabs"
        className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
      >
        {ORDER_TABS.map((tab) => {
          const count = tabCounts.get(tab.key) ?? 0;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => {
                setConfirmRejectId(null);
                setActiveTab(tab.key);
              }}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                isActive
                  ? 'border-accent bg-accent text-[#202020]'
                  : 'border-border-subtle bg-card text-muted hover:text-foreground'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                  isActive
                    ? 'bg-[#202020] text-accent'
                    : 'bg-surface text-foreground'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {visibleOrders.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
          title={currentTabConfig.emptyTitle}
          description={currentTabConfig.emptyDescription}
        />
      ) : (
        <div className="space-y-3">
          {visibleOrders.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            const isConfirmingReject = confirmRejectId === order.id;

            return (
              <Card key={order.id} className="space-y-4 p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-base font-bold text-foreground">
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

                    <p className="text-sm font-medium text-foreground">
                      {order.customerName} •{' '}
                      {order.deliveryMethod === 'room_delivery' ? (
                        <span className="text-accent">
                          {order.hostelBlock ? `${order.hostelBlock} • ` : ''}
                          {order.roomNumber ? `Room ${order.roomNumber}` : 'Room Delivery'}
                        </span>
                      ) : (
                        <span className="text-muted">
                          {order.roomNumber ? `Room ${order.roomNumber} • ` : ''}
                          Self Pickup from seller&apos;s room
                        </span>
                      )}
                    </p>

                    {order.contactNumber ? (
                      <p className="inline-flex items-center gap-1.5 text-xs text-muted">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        {order.contactNumber}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-col items-start sm:items-end gap-1">
                    <span className="font-mono text-lg font-bold text-accent tabular-nums">
                      {formatInr(order.totalAmountInr)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted">
                      <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
                      Cash at Pickup ({order.paymentStatus})
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-border-subtle bg-surface p-3.5">
                  <ul className="space-y-1.5 text-xs">
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-3 text-muted"
                      >
                        <span className="min-w-0 break-words font-medium text-foreground">
                          {item.productName} × {item.quantity}
                        </span>
                        <span className="shrink-0 font-mono tabular-nums">
                          {formatInr(item.subtotalInr)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {order.status === 'pending' ? (
                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border-subtle pt-4">
                    {isConfirmingReject ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-red-300">
                          Confirm reject order?
                        </span>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={isMutating}
                          onClick={() => {
                            setConfirmRejectId(null);
                            void updateOrderStatus(order.id, 'rejected');
                          }}
                        >
                          Yes, Reject
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isMutating}
                          onClick={() => setConfirmRejectId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={isMutating}
                          onClick={() => setConfirmRejectId(order.id)}
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          disabled={isMutating}
                          onClick={() =>
                            void updateOrderStatus(order.id, 'accepted')
                          }
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          Accept Order
                        </Button>
                      </>
                    )}
                  </div>
                ) : order.status === 'accepted' ? (
                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border-subtle pt-4">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isMutating}
                      onClick={() =>
                        void updateOrderStatus(order.id, 'preparing')
                      }
                    >
                      <ChefHat className="h-4 w-4" aria-hidden="true" />
                      Start Preparing
                    </Button>
                    <Button
                      size="sm"
                      disabled={isMutating}
                      onClick={() => void updateOrderStatus(order.id, 'ready')}
                    >
                      <PackageCheck className="h-4 w-4" aria-hidden="true" />
                      Mark Ready
                    </Button>
                  </div>
                ) : order.status === 'preparing' ? (
                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border-subtle pt-4">
                    <Button
                      size="sm"
                      disabled={isMutating}
                      onClick={() => void updateOrderStatus(order.id, 'ready')}
                    >
                      <PackageCheck className="h-4 w-4" aria-hidden="true" />
                      Mark Ready
                    </Button>
                  </div>
                ) : order.status === 'ready' ? (
                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border-subtle pt-4">
                    <Button
                      size="sm"
                      disabled={isMutating}
                      onClick={() =>
                        void updateOrderStatus(order.id, 'completed', 'paid')
                      }
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Mark Completed (Cash Collected)
                    </Button>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-8 text-sm text-muted">Loading orders...</Card>
      }
    >
      <AdminOrdersContent />
    </Suspense>
  );
}
