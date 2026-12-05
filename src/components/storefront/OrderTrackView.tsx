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
  MapPin,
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
import { ORDER_STATUS_MESSAGES } from '@/lib/orders/workflow';
import { formatInr, formatTimeShort } from '@/lib/utils/format';
import type { DataSource, OrderStatus, PublicOrderTracking } from '@/types';

const STATUS_SEQUENCE: OrderStatus[] = [
  'pending',
  'accepted',
  'preparing',
  'ready',
  'completed',
];

function StatusIcon({ status }: { status: OrderStatus }) {
  const cls = 'h-6 w-6 shrink-0';
  switch (status) {
    case 'preparing':
      return <ChefHat className={`${cls} text-foreground`} aria-hidden="true" />;
    case 'ready':
    case 'completed':
      return <PackageCheck className={`${cls} text-success`} aria-hidden="true" />;
    case 'rejected':
    case 'cancelled':
      return <XCircle className={`${cls} text-danger`} aria-hidden="true" />;
    case 'accepted':
      return <CheckCircle2 className={`${cls} text-success`} aria-hidden="true" />;
    case 'pending':
    default:
      return <Clock className={`${cls} text-foreground`} aria-hidden="true" />;
  }
}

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
      <div className="mx-auto max-w-2xl space-y-5">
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
      <div className="mx-auto max-w-2xl space-y-5">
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
          description="This tracking token does not match any active order."
          action={
            <Link href="/">
              <Button>Back to Storefront</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const statusMeta = ORDER_STATUS_META[order.status];
  const statusMessage = ORDER_STATUS_MESSAGES[order.status];
  const isNegative =
    order.status === 'rejected' || order.status === 'cancelled';
  const currentStepIdx = STATUS_SEQUENCE.indexOf(order.status);

  const statusBannerStyle = isNegative
    ? 'border-danger/30 bg-danger/8'
    : order.status === 'ready' || order.status === 'completed'
      ? 'border-success/35 bg-success/10'
      : 'border-accent/60 bg-accent/20';

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Storefront
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {source === 'supabase' ? (
            <>
              <Badge tone={connectionState === 'live' ? 'success' : 'warning'}>
                {connectionState === 'live' ? (
                  <>
                    <Wifi className="h-3 w-3" aria-hidden="true" />
                    Live Updates
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3" aria-hidden="true" />
                    Reconnecting
                  </>
                )}
              </Badge>
              <Button
                variant="outline"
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
          label="Order Tracking Preview"
          description="Showing a sample order status preview."
        />
      ) : null}

      {error ? (
        <div
          role="status"
          className="rounded-xl border border-accent/60 bg-accent/20 px-4 py-3 text-xs text-foreground"
        >
          {error} Showing last synced order state.
        </div>
      ) : null}

      {/* Compact Prominent Status Card */}
      <Card className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Order Number
            </p>
            <h1 className="mt-0.5 font-mono text-2xl font-bold tracking-tight text-foreground">
              {order.orderNumber}
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {order.shopName} • Placed at {formatTimeShort(order.createdAt)}
              </span>
            </p>
          </div>

          <Badge tone={statusMeta.tone} className="px-3 py-1 text-xs font-semibold">
            {statusMeta.label}
          </Badge>
        </div>

        <div
          className={`flex items-start gap-3.5 rounded-2xl border p-4 ${statusBannerStyle}`}
        >
          <StatusIcon status={order.status} />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-base font-semibold text-foreground">
              {statusMessage}
            </p>
            <p className="text-xs text-muted">
              {order.status === 'ready'
                ? `Pickup point: ${order.shopLocation} (${order.shopName})`
                : order.status === 'completed'
                  ? 'Paid in cash at pickup.'
                  : isNegative
                    ? 'No cash payment is due.'
                    : `Status updates automatically as ${order.shopName} processes your order.`}
            </p>
          </div>
        </div>

        {!isNegative ? (
          <div
            aria-label="Order stage indicator"
            className="flex items-center justify-between gap-1.5 pt-1"
          >
            {STATUS_SEQUENCE.map((step, index) => {
              const reached = index <= currentStepIdx;
              const isCurrent = index === currentStepIdx;
              return (
                <div
                  key={step}
                  className="flex flex-1 flex-col items-center gap-1.5"
                >
                  <span
                    className={`h-1.5 w-full rounded-full transition-colors ${
                      isCurrent
                        ? 'bg-accent'
                        : reached
                          ? 'bg-success'
                          : 'bg-surface'
                    }`}
                  />
                  <span
                    className={`hidden sm:block text-[10px] font-medium capitalize ${
                      isCurrent
                        ? 'font-semibold text-foreground'
                        : reached
                          ? 'text-success'
                          : 'text-muted'
                    }`}
                  >
                    {step}
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}
      </Card>

      {/* Compact Items & Pickup Details */}
      <Card className="divide-y divide-border-subtle">
        <div className="space-y-3 p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
            Ordered Items
          </h2>
          <ul className="space-y-2 text-sm">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3"
              >
                <span className="min-w-0 break-words font-medium text-foreground">
                  {item.productName} × {item.quantity}
                </span>
                <span className="shrink-0 font-mono font-semibold text-foreground tabular-nums">
                  {formatInr(item.subtotalInr)}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-base font-bold text-foreground">
            <span>Total Amount</span>
            <span className="font-mono tabular-nums">
              {formatInr(order.totalAmountInr)}
            </span>
          </div>
        </div>

        <div className="grid gap-3 bg-surface/55 p-5 text-xs sm:grid-cols-2 sm:p-6">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
            <div>
              <p className="font-semibold text-foreground">Pickup Location</p>
              <p className="mt-0.5 text-muted">
                {order.shopName} • {order.shopLocation}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
            <div>
              <p className="font-semibold text-foreground">Payment Method</p>
              <p className="mt-0.5 text-muted">Cash at Pickup</p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
