'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ChefHat,
  Clock,
  Info,
  PackageCheck,
  Radar,
  RefreshCw,
  Store,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { SampleDataNotice } from '@/components/shared/SampleDataNotice';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ORDER_STATUS_META } from '@/config/site';
import { useOrderTrackingRealtime } from '@/hooks/useRealtime';
import { useDemoShop } from '@/hooks/useShopDemoState';
import { SAMPLE_SHOP } from '@/lib/data/sample-data';
import { PICKUP_INSTRUCTIONS } from '@/lib/orders/workflow';
import { formatInr, formatTimeShort } from '@/lib/utils/format';
import type { DataSource, OrderStatus, PublicOrderTracking } from '@/types';

const WORKFLOW_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready for Pickup' },
  { key: 'completed', label: 'Completed' },
];

interface OrderTrackViewProps {
  token: string;
  channelKey: string;
  initialOrder: PublicOrderTracking | null;
  source: DataSource;
  initialError?: string | null;
}

export function OrderTrackView({
  token,
  channelKey,
  initialOrder,
  source,
  initialError = null,
}: OrderTrackViewProps) {
  const demo = useDemoShop();
  const [liveOrder, setLiveOrder] = useState<PublicOrderTracking | null>(
    initialOrder
  );
  const [error, setError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const sampleMatch =
    source === 'sample'
      ? demo.orders.find(
          (entry) =>
            entry.trackingToken?.toLowerCase() === token.trim().toLowerCase()
        ) ?? null
      : null;

  const order: PublicOrderTracking | null =
    source === 'sample'
      ? sampleMatch
        ? {
            id: sampleMatch.id,
            shopId: sampleMatch.shopId,
            shopName: SAMPLE_SHOP.hostelName,
            shopLocation: SAMPLE_SHOP.locationLabel,
            orderNumber: sampleMatch.orderNumber,
            deliveryMethod: sampleMatch.deliveryMethod,
            hostelBlock: sampleMatch.hostelBlock ?? null,
            roomNumber: sampleMatch.roomNumber,
            status: sampleMatch.status,
            paymentMethod: sampleMatch.paymentMethod,
            paymentStatus: sampleMatch.paymentStatus,
            totalAmountInr: sampleMatch.totalAmountInr,
            items: sampleMatch.items,
            createdAt: sampleMatch.createdAt,
            updatedAt: sampleMatch.updatedAt,
          }
        : null
      : liveOrder;

  const refreshOrder = useCallback(async () => {
    if (source !== 'supabase') return;
    setIsRefreshing(true);
    try {
      const response = await fetch(
        `/api/orders/track/${encodeURIComponent(token)}`,
        { cache: 'no-store' }
      );
      const payload = (await response.json()) as {
        order?: PublicOrderTracking;
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? 'Unable to refresh order status.');
        return;
      }
      if (payload.order) {
        setLiveOrder(payload.order);
        setError(null);
      }
    } catch {
      setError('Connection interrupted while refreshing status.');
    } finally {
      setIsRefreshing(false);
    }
  }, [source, token]);

  const connectionState = useOrderTrackingRealtime(
    channelKey,
    source === 'supabase' && Boolean(order),
    () => {
      void refreshOrder();
    }
  );

  if (error && !order) {
    return (
      <div className="space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Storefront
        </Link>

        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" aria-hidden="true" />}
          title="Unable to verify tracking link"
          description={error}
          action={
            <Button
              variant="secondary"
              onClick={() => void refreshOrder()}
              disabled={isRefreshing}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry Lookup
            </Button>
          }
        />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Storefront
        </Link>

        <EmptyState
          icon={<Radar className="h-6 w-6" aria-hidden="true" />}
          title="Invalid or expired tracking link"
          description={
            source === 'sample'
              ? `No sample order matched "${token}". Try rm-night-104 to preview the tracking timeline.`
              : 'This tracking token does not match any order.'
          }
          action={
            <Link href={source === 'sample' ? '/track/rm-night-104' : '/'}>
              <Button>
                {source === 'sample'
                  ? 'Open Sample Order (rm-night-104)'
                  : 'Back to Storefront'}
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const currentStepIndex = WORKFLOW_STEPS.findIndex(
    (step) => step.key === order.status
  );
  const statusMeta = ORDER_STATUS_META[order.status];
  const isTerminatedNegative =
    order.status === 'rejected' || order.status === 'cancelled';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Storefront
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Order {order.orderNumber}
            </h1>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            <Store className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>
              {order.shopName} • {order.shopLocation}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs text-muted">
            <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
            Placed at {formatTimeShort(order.createdAt)}
          </span>
          {source === 'supabase' ? (
            <>
              <Badge
                tone={connectionState === 'live' ? 'success' : 'warning'}
              >
                {connectionState === 'live' ? (
                  <>
                    <Wifi className="h-3 w-3" aria-hidden="true" />
                    Live
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3" aria-hidden="true" />
                    Reconnecting
                  </>
                )}
              </Badge>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void refreshOrder()}
                disabled={isRefreshing}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Refresh
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {source === 'sample' ? (
        <SampleDataNotice
          label="Order Tracking Preview — Sample Order"
          description="Configure Supabase in .env.local to track live orders via SHA-256 hashed tokens and Realtime updates."
        />
      ) : null}

      {error ? (
        <div
          role="status"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          {error} Showing last synced order state.
        </div>
      ) : null}

      <Card className="p-5 sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
          Order Status
        </h2>

        {isTerminatedNegative ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
            <XCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-red-400"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-red-300">
                {order.status === 'rejected'
                  ? 'Order Rejected by Seller'
                  : 'Order Cancelled'}
              </p>
              <p className="mt-0.5 text-xs text-red-200/80">
                {order.status === 'rejected'
                  ? 'The seller could not fulfill this order right now. No cash payment is due.'
                  : 'This order has been cancelled. No cash payment is due.'}
              </p>
            </div>
          </div>
        ) : (
          <ol className="mt-5 grid gap-3 sm:grid-cols-5">
            {WORKFLOW_STEPS.map((step, index) => {
              const completed = index <= currentStepIndex;
              const isCurrent = index === currentStepIndex;
              return (
                <li
                  key={step.key}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isCurrent
                      ? 'border-accent bg-accent/10'
                      : completed
                        ? 'border-emerald-500/30 bg-emerald-500/8'
                        : 'border-border-subtle bg-[#1b1b1b]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {step.key === 'preparing' ? (
                      <ChefHat
                        className={`h-4 w-4 ${
                          completed ? 'text-accent' : 'text-muted'
                        }`}
                        aria-hidden="true"
                      />
                    ) : step.key === 'ready' || step.key === 'completed' ? (
                      <PackageCheck
                        className={`h-4 w-4 ${
                          completed ? 'text-emerald-400' : 'text-muted'
                        }`}
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className={`h-4 w-4 ${
                          completed ? 'text-emerald-400' : 'text-muted'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <span className="font-mono text-[11px] text-muted">
                      0{index + 1}
                    </span>
                  </div>
                  <p
                    className={`mt-2 text-xs font-semibold ${
                      completed ? 'text-foreground' : 'text-muted'
                    }`}
                  >
                    {step.label}
                  </p>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-4 p-5 sm:p-6">
          <h2 className="text-base font-semibold text-foreground">
            Pickup &amp; Payment Details
          </h2>
          <div className="space-y-3 text-sm text-muted">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
              <span>Store</span>
              <span className="font-medium text-foreground text-right">
                {order.shopName}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
              <span>Delivery Method</span>
              <Badge
                tone={
                  order.deliveryMethod === 'room_delivery' ? 'accent' : 'neutral'
                }
              >
                {order.deliveryMethod === 'room_delivery'
                  ? 'ROOM DELIVERY'
                  : 'SELF PICKUP'}
              </Badge>
            </div>
            {order.deliveryMethod === 'room_delivery' ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
                <span>Delivery Room</span>
                <span className="font-medium text-foreground text-right">
                  {order.hostelBlock ? `${order.hostelBlock} • ` : ''}
                  Room {order.roomNumber}
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
                <span>Pickup Location</span>
                <span className="font-medium text-foreground text-right">
                  {order.shopLocation}
                </span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
              <span>Payment Method</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Banknote className="h-4 w-4 text-accent" aria-hidden="true" />
                CASH AT PICKUP
              </span>
            </div>

            <div className="rounded-xl border border-accent/25 bg-accent/8 p-3.5">
              <div className="flex items-start gap-2.5">
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <p className="text-xs leading-relaxed text-foreground/90">
                  {order.deliveryMethod === 'room_delivery'
                    ? `Room Delivery to ${order.hostelBlock ? `${order.hostelBlock}, ` : ''}Room ${order.roomNumber}. Wait for the seller to prepare and bring your order.`
                    : PICKUP_INSTRUCTIONS}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card className="space-y-4 p-5 sm:p-6">
          <h2 className="text-base font-semibold text-foreground">
            Ordered Items
          </h2>
          <ul className="space-y-2.5 text-sm">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 text-muted"
              >
                <span className="min-w-0 break-words">
                  {item.productName} × {item.quantity}{' '}
                  <span className="text-xs opacity-75">
                    ({formatInr(item.unitPriceInr)} ea)
                  </span>
                </span>
                <span className="shrink-0 font-mono text-foreground tabular-nums">
                  {formatInr(item.subtotalInr)}
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between border-t border-border-subtle pt-3 font-bold text-foreground">
              <span>Total Amount</span>
              <span className="font-mono text-accent tabular-nums">
                {formatInr(order.totalAmountInr)}
              </span>
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
