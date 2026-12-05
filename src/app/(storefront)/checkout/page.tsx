'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  DoorClosed,
  Home,
  Info,
  LockKeyhole,
  Store,
} from 'lucide-react';
import { SampleDataNotice } from '@/components/shared/SampleDataNotice';
import { useStorefront } from '@/components/storefront/StorefrontProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { useCart } from '@/hooks/useCart';
import {
  PICKUP_INSTRUCTIONS,
  ROOM_DELIVERY_MIN_SUBTOTAL_INR,
} from '@/lib/orders/workflow';
import { formatInr } from '@/lib/utils/format';
import type { CartItem } from '@/types';

export default function CheckoutPage() {
  const router = useRouter();
  const {
    shopId: cartShopId,
    items,
    subtotalInr,
    totalItems,
    deliveryMethod,
    isRoomDeliveryAllowed,
    deliveryNotice,
    isHydrated,
    replaceItems,
    clearCart,
    setDeliveryMethod,
    clearDeliveryNotice,
  } = useCart();
  const { shops, shop: defaultShop, source } = useStorefront();
  const shop = shops.find((s) => s.id === cartShopId) ?? defaultShop;

  const [customerName, setCustomerName] = useState('');
  const [hostelBlock, setHostelBlock] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : ''
  );
  const [isRevalidating, setIsRevalidating] = useState(false);
  const [revalidationWarnings, setRevalidationWarnings] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrated || source !== 'supabase' || !shop?.id || items.length === 0) {
      return;
    }

    let cancelled = false;
    const revalidateBeforeCheckout = async () => {
      setIsRevalidating(true);
      try {
        const res = await fetch('/api/cart/revalidate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            shopId: shop.id,
            items: items.map((entry) => ({
              productId: entry.product.id,
              quantity: entry.quantity,
              expectedPriceInr: entry.product.priceInr,
            })),
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          validItems?: CartItem[];
          issues?: string[];
        };
        if (cancelled) return;
        if (Array.isArray(data.issues) && data.issues.length > 0) {
          setRevalidationWarnings(data.issues);
          if (Array.isArray(data.validItems)) {
            replaceItems(data.validItems);
          }
        }
      } catch {
        // Server RPC still enforces full validation at submit time
      } finally {
        if (!cancelled) setIsRevalidating(false);
      }
    };

    void revalidateBeforeCheckout();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, source, shop?.id]);

  const effectiveDeliveryMethod = isRoomDeliveryAllowed
    ? deliveryMethod
    : 'self_pickup';

  const isShopClosed = Boolean(shop && !shop.isOpen);
  const canSubmit =
    source === 'supabase' &&
    !isShopClosed &&
    isHydrated &&
    items.length > 0 &&
    !isRevalidating &&
    !isSubmitting;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    if (source !== 'supabase' || !shop) {
      setSubmitError(
        'Live checkout requires Supabase credentials in .env.local.'
      );
      return;
    }

    if (!shop.isOpen) {
      setSubmitError('This store is currently closed and not accepting orders.');
      return;
    }

    const trimmedName = customerName.trim();
    const trimmedBlock = hostelBlock.trim();
    const trimmedRoom = roomNumber.trim();
    const trimmedContact = contactNumber.trim();

    if (trimmedName.length < 2) {
      setSubmitError('Please enter your full name (at least 2 characters).');
      return;
    }

    if (effectiveDeliveryMethod === 'room_delivery') {
      if (!isRoomDeliveryAllowed) {
        setSubmitError(
          `Room delivery is only available when order subtotal is above ₹${ROOM_DELIVERY_MIN_SUBTOTAL_INR}.`
        );
        return;
      }
      if (!trimmedBlock) {
        setSubmitError('Please enter your hostel / block for room delivery.');
        return;
      }
      if (!trimmedRoom) {
        setSubmitError('Please enter your room number for room delivery.');
        return;
      }
    }

    if (trimmedContact && !/^[+\d\s\-()]{7,20}$/.test(trimmedContact)) {
      setSubmitError('Please enter a valid contact number or leave it blank.');
      return;
    }

    if (items.length === 0) {
      setSubmitError('Your cart is empty.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopId: shop.id,
          customerName: trimmedName,
          deliveryMethod: effectiveDeliveryMethod,
          hostelBlock:
            effectiveDeliveryMethod === 'room_delivery'
              ? trimmedBlock
              : undefined,
          roomNumber:
            effectiveDeliveryMethod === 'room_delivery'
              ? trimmedRoom
              : undefined,
          contactNumber: trimmedContact || undefined,
          idempotencyKey: idempotencyKey || undefined,
          items: items.map((entry) => ({
            productId: entry.product.id,
            quantity: entry.quantity,
          })),
        }),
      });

      const payload = (await response.json()) as {
        orderNumber?: string;
        trackingToken?: string;
        error?: string;
      };

      if (!response.ok || !payload.trackingToken) {
        setSubmitError(payload.error ?? 'Failed to place order.');
        if (
          response.status !== 409 &&
          typeof crypto !== 'undefined' &&
          typeof crypto.randomUUID === 'function'
        ) {
          setIdempotencyKey(crypto.randomUUID());
        }
        return;
      }

      clearCart();
      router.push(`/track/${payload.trackingToken}`);
    } catch {
      setSubmitError('Network error while placing your order. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isHydrated && items.length === 0) {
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
          icon={<Banknote className="h-6 w-6" aria-hidden="true" />}
          title="Your cart is empty"
          description="Add snacks or drinks to your cart before proceeding to checkout."
          action={
            <Link href="/">
              <Button>Browse Storefront</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Cart
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            Guest Checkout
          </h1>
          <p className="text-sm text-muted">
            No account needed — submit your details and get a private order
            tracking link.
          </p>
        </div>

        <Badge tone="accent">
          <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
          CASH AT PICKUP
        </Badge>
      </div>

      {source === 'sample' ? (
        <SampleDataNotice
          label="Sample Mode — Checkout Disabled"
          description="Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local to place real server-verified orders."
        />
      ) : null}

      {isShopClosed ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <DoorClosed
            className="mt-0.5 h-5 w-5 shrink-0 text-red-400"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-red-300">
              {shop?.hostelName ?? 'Store'} is currently closed
            </p>
            <p className="mt-0.5 text-xs text-red-200/80">
              New orders cannot be placed while the shop is closed. Existing
              tracking links remain active.
            </p>
          </div>
        </div>
      ) : null}

      {deliveryNotice ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200"
        >
          <span>{deliveryNotice}</span>
          <button
            type="button"
            onClick={clearDeliveryNotice}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {revalidationWarnings.length > 0 ? (
        <div
          role="status"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-1.5"
        >
          <div className="flex items-center gap-2 font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Your cart was refreshed with latest store stock</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5">
            {revalidationWarnings.map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.9fr] lg:items-start">
        <Card className="space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-4">
            <h2 className="text-base font-semibold text-foreground">
              Delivery Method &amp; Details
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <LockKeyhole
                className="h-3.5 w-3.5 text-accent"
                aria-hidden="true"
              />
              No signup required
            </span>
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 space-y-2.5">
              <span className="block text-xs font-medium uppercase tracking-wider text-muted">
                Choose Delivery Option *
              </span>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('self_pickup')}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    effectiveDeliveryMethod === 'self_pickup'
                      ? 'border-accent bg-accent/10'
                      : 'border-border-subtle bg-[#1b1b1b] hover:border-white/20'
                  }`}
                >
                  <Store
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      effectiveDeliveryMethod === 'self_pickup'
                        ? 'text-accent'
                        : 'text-muted'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      Self Pickup
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Collect directly from seller&apos;s room.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={!isRoomDeliveryAllowed}
                  onClick={() => setDeliveryMethod('room_delivery')}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                    !isRoomDeliveryAllowed
                      ? 'border-border-subtle bg-[#161616] opacity-55 cursor-not-allowed'
                      : effectiveDeliveryMethod === 'room_delivery'
                        ? 'border-accent bg-accent/10 cursor-pointer'
                        : 'border-border-subtle bg-[#1b1b1b] hover:border-white/20 cursor-pointer'
                  }`}
                >
                  <Home
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      effectiveDeliveryMethod === 'room_delivery'
                        ? 'text-accent'
                        : 'text-muted'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      Room Delivery
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {isRoomDeliveryAllowed
                        ? 'Receive the order at your hostel room.'
                        : `Requires order above ₹${ROOM_DELIVERY_MIN_SUBTOTAL_INR}.`}
                    </p>
                  </div>
                </button>
              </div>

              {!isRoomDeliveryAllowed ? (
                <p className="text-xs text-amber-300/90">
                  Room delivery requires a merchandise subtotal strictly above ₹
                  {ROOM_DELIVERY_MIN_SUBTOTAL_INR}. Current subtotal:{' '}
                  {formatInr(subtotalInr)} — Self Pickup is selected automatically.
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <Input
                id="customer-name"
                label="Customer Name *"
                placeholder="e.g. Aarav Sharma"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
                disabled={source === 'sample' || isSubmitting || isShopClosed}
              />
            </div>

            {effectiveDeliveryMethod === 'room_delivery' ? (
              <>
                <Input
                  id="hostel-block"
                  label="Hostel / Block *"
                  placeholder="e.g. Block C"
                  value={hostelBlock}
                  onChange={(e) => setHostelBlock(e.target.value)}
                  required
                  disabled={source === 'sample' || isSubmitting || isShopClosed}
                />
                <Input
                  id="room-number"
                  label="Room Number *"
                  placeholder="e.g. C-214"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  required
                  disabled={source === 'sample' || isSubmitting || isShopClosed}
                />
              </>
            ) : null}

            <div className="sm:col-span-2">
              <Input
                id="contact-number"
                label="Contact Number (Optional)"
                placeholder="e.g. +91 98XXXXXXXX"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                disabled={source === 'sample' || isSubmitting || isShopClosed}
                hint="Only visible to the seller in case they need to reach you."
              />
            </div>

            <div className="sm:col-span-2 rounded-xl border border-accent/25 bg-accent/8 p-4">
              <div className="flex items-start gap-2.5">
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                    {effectiveDeliveryMethod === 'room_delivery'
                      ? 'Room Delivery • Cash on Delivery'
                      : `Self Pickup (${shop?.address ?? shop?.locationLabel ?? "Seller's Room"})`}
                  </p>
                  <p className="text-xs leading-relaxed text-foreground/90">
                    {effectiveDeliveryMethod === 'room_delivery'
                      ? 'Seller will deliver your order directly to your hostel block and room once prepared.'
                      : PICKUP_INSTRUCTIONS}
                  </p>
                </div>
              </div>
            </div>

            {submitError ? (
              <div
                role="alert"
                className="sm:col-span-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300"
              >
                {submitError}
              </div>
            ) : null}

            <div className="sm:col-span-2 pt-1 flex flex-wrap items-center justify-between gap-3">
              <Button type="submit" size="lg" disabled={!canSubmit}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isRevalidating
                    ? 'Checking Availability...'
                    : isSubmitting
                      ? 'Placing Order...'
                      : source === 'sample'
                        ? 'Configure Supabase to Order'
                        : isShopClosed
                          ? 'Shop Currently Closed'
                          : effectiveDeliveryMethod === 'room_delivery'
                            ? 'Place Room Delivery Order'
                            : 'Place Self Pickup Order'}
                </span>
              </Button>

              {source === 'sample' ? (
                <Link href="/track/rm-night-104">
                  <Button variant="outline" size="lg">
                    Preview Sample Tracking
                  </Button>
                </Link>
              ) : null}
            </div>
          </form>
        </Card>

        <Card className="space-y-4 p-5 sm:p-6">
          <h2 className="text-base font-semibold text-foreground">
            Order Summary ({isHydrated ? totalItems : 0})
          </h2>

          {isHydrated && items.length > 0 ? (
            <ul className="space-y-2.5 text-sm">
              {items.map(({ product, quantity }) => (
                <li
                  key={product.id}
                  className="flex items-start justify-between gap-2 text-muted"
                >
                  <span className="min-w-0 break-words">
                    {product.name} × {quantity}{' '}
                    <span className="text-xs opacity-75">
                      ({formatInr(product.priceInr)} ea)
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-foreground tabular-nums">
                    {formatInr(product.priceInr * quantity)}
                  </span>
                </li>
              ))}
              <li className="flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-muted">
                <span>Delivery Method</span>
                <span className="font-semibold text-accent">
                  {effectiveDeliveryMethod === 'room_delivery'
                    ? 'ROOM DELIVERY'
                    : 'SELF PICKUP'}
                </span>
              </li>
              {effectiveDeliveryMethod === 'room_delivery' &&
              (hostelBlock.trim() || roomNumber.trim()) ? (
                <li className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span>Deliver To</span>
                  <span className="font-medium text-foreground text-right">
                    {[hostelBlock.trim(), roomNumber.trim() ? `Room ${roomNumber.trim()}` : '']
                      .filter(Boolean)
                      .join(' • ')}
                  </span>
                </li>
              ) : null}
              <li className="flex items-center justify-between text-xs text-muted">
                <span>Payment Method</span>
                <span className="font-semibold text-foreground">
                  CASH AT PICKUP
                </span>
              </li>
              <li className="flex items-center justify-between border-t border-border-subtle pt-3 font-bold text-foreground">
                <span>Total Amount</span>
                <span className="font-mono text-accent tabular-nums">
                  {formatInr(subtotalInr)}
                </span>
              </li>
            </ul>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
