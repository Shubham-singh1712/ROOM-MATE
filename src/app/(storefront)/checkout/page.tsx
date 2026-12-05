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
  MessageCircle,
  Phone,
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
  buildRoomDeliveryWhatsAppUrl,
  formatTelHref,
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
  const canSubmitSelfPickup =
    source === 'supabase' &&
    effectiveDeliveryMethod === 'self_pickup' &&
    !isShopClosed &&
    isHydrated &&
    items.length > 0 &&
    !isRevalidating &&
    !isSubmitting;

  const telHref = formatTelHref(shop?.contactPhone);
  const whatsappHref = buildRoomDeliveryWhatsAppUrl(shop?.contactPhone, {
    shopName: shop?.name ?? 'ROOMMART',
    customerName,
    roomNumber,
    items: items.map((entry) => ({
      name: entry.product.name,
      quantity: entry.quantity,
      unitPriceInr: entry.product.priceInr,
    })),
    totalInr: subtotalInr,
  });

  const handleSelfPickupSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    if (effectiveDeliveryMethod !== 'self_pickup') {
      setSubmitError(
        'Room delivery is arranged directly with the seller via phone or WhatsApp.'
      );
      return;
    }

    if (source !== 'supabase' || !shop) {
      setSubmitError(
        'Live checkout requires Supabase credentials to place orders.'
      );
      return;
    }

    if (!shop.isOpen) {
      setSubmitError('This store is currently closed and not accepting orders.');
      return;
    }

    const trimmedName = customerName.trim();
    const trimmedRoom = roomNumber.trim();
    const trimmedContact = contactNumber.trim();

    if (trimmedName.length < 2) {
      setSubmitError('Please enter your full name (at least 2 characters).');
      return;
    }

    if (!trimmedRoom) {
      setSubmitError('Please enter your hostel room number.');
      return;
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
          roomNumber: trimmedRoom,
          deliveryMethod: 'self_pickup',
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
            Checkout
          </h1>
          <p className="text-sm text-muted">
            No account needed — place a Self Pickup order and track it live.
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
          description="Live ordering connects to Supabase."
        />
      ) : null}

      {isShopClosed ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-foreground"
        >
          <DoorClosed
            className="mt-0.5 h-5 w-5 shrink-0 text-danger"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-danger">
              {shop?.hostelName ?? 'Store'} is currently closed
            </p>
            <p className="mt-0.5 text-xs text-foreground/85">
              New orders cannot be placed while the shop is closed. Existing
              tracking links remain active.
            </p>
          </div>
        </div>
      ) : null}

      {deliveryNotice ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/60 bg-accent/20 p-4 text-xs text-foreground"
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
          className="rounded-xl border border-accent/60 bg-accent/20 p-4 text-xs text-foreground space-y-1.5"
        >
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Your cart was refreshed with latest store stock</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-foreground/85">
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
              Order &amp; Delivery Options
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <LockKeyhole
                className="h-3.5 w-3.5 text-foreground"
                aria-hidden="true"
              />
              No signup required
            </span>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-medium uppercase tracking-wider text-muted">
              Choose Delivery Method
            </span>

            {isRoomDeliveryAllowed ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitError(null);
                    setDeliveryMethod('self_pickup');
                  }}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    effectiveDeliveryMethod === 'self_pickup'
                      ? 'border-accent bg-accent/22'
                      : 'border-border-subtle bg-surface hover:border-foreground/25'
                  }`}
                >
                  <Store
                    className="mt-0.5 h-4 w-4 shrink-0 text-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      Self Pickup
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Place order normally and pay cash at pickup.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSubmitError(null);
                    setDeliveryMethod('room_delivery');
                  }}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    effectiveDeliveryMethod === 'room_delivery'
                      ? 'border-accent bg-accent/22'
                      : 'border-border-subtle bg-surface hover:border-foreground/25'
                  }`}
                >
                  <Home
                    className="mt-0.5 h-4 w-4 shrink-0 text-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      Room Delivery
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Contact the seller to arrange payment and delivery.
                    </p>
                  </div>
                </button>
              </div>
            ) : (
              <div className="space-y-2 rounded-xl border border-border-subtle bg-surface p-4">
                <div className="flex items-center gap-2.5">
                  <Store className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
                  <p className="text-sm font-semibold text-foreground">
                    Self Pickup Only
                  </p>
                </div>
                <p className="text-xs leading-relaxed text-muted">
                  Room delivery requires a cart subtotal strictly above ₹
                  {ROOM_DELIVERY_MIN_SUBTOTAL_INR}. Current subtotal:{' '}
                  <span className="font-semibold text-foreground">
                    {formatInr(subtotalInr)}
                  </span>
                  . Place your Self Pickup order below and pay cash when collecting.
                </p>
              </div>
            )}
          </div>

          {effectiveDeliveryMethod === 'self_pickup' ? (
            <form
              onSubmit={handleSelfPickupSubmit}
              className="grid gap-4 sm:grid-cols-2"
            >
              <Input
                id="customer-name"
                label="Your Name *"
                placeholder="e.g. Aarav Sharma"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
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

              <div className="sm:col-span-2 rounded-xl border border-accent/55 bg-accent/18 p-4">
                <div className="flex items-start gap-2.5">
                  <Info
                    className="mt-0.5 h-4 w-4 shrink-0 text-foreground"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
                      Self Pickup ({shop?.address ?? shop?.locationLabel ?? "Seller's Room"})
                    </p>
                    <p className="text-xs leading-relaxed text-foreground/85">
                      {PICKUP_INSTRUCTIONS}
                    </p>
                  </div>
                </div>
              </div>

              {submitError ? (
                <div
                  role="alert"
                  className="sm:col-span-2 rounded-xl border border-danger/35 bg-danger/10 p-3 text-xs font-medium text-danger"
                >
                  {submitError}
                </div>
              ) : null}

              <div className="sm:col-span-2 pt-1 flex flex-wrap items-center justify-between gap-3">
                <Button type="submit" size="lg" disabled={!canSubmitSelfPickup}>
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
                            : 'Place Self Pickup Order'}
                  </span>
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-accent/60 bg-accent/20 p-4 space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Manual Room Delivery Confirmation Required
                </p>
                <p className="text-xs leading-relaxed text-foreground/90">
                  Online payment is not yet integrated, so room delivery requires
                  direct seller confirmation and payment arrangement. Contact{' '}
                  <span className="font-semibold">{shop?.name ?? 'the seller'}</span>{' '}
                  directly below — delivery will be arranged once they confirm.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="delivery-customer-name"
                  label="Your Name (Included in WhatsApp)"
                  placeholder="e.g. Aarav Sharma"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
                <Input
                  id="delivery-room-number"
                  label="Your Room Number (Included in WhatsApp)"
                  placeholder="e.g. C-214"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                />
              </div>

              {shop?.contactPhone ? (
                <div className="rounded-xl border border-border-subtle bg-surface p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium uppercase tracking-wider text-muted">
                      Seller Contact Number
                    </span>
                    <span className="font-mono text-sm font-bold text-foreground">
                      {shop.contactPhone}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    {telHref ? (
                      <a href={telHref} className="w-full sm:flex-1">
                        <Button variant="outline" size="lg" className="w-full">
                          <Phone className="h-4 w-4" aria-hidden="true" />
                          <span>Call {shop.contactPhone}</span>
                        </Button>
                      </a>
                    ) : null}

                    {whatsappHref ? (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full sm:flex-1"
                      >
                        <Button size="lg" className="w-full">
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                          <span>WhatsApp Order Summary</span>
                        </Button>
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-border-subtle bg-surface p-4 text-xs text-muted">
                  The seller has not added a contact phone number yet. Switch to{' '}
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('self_pickup')}
                    className="font-semibold text-foreground underline cursor-pointer"
                  >
                    Self Pickup
                  </button>{' '}
                  to place your order now.
                </div>
              )}

              <p className="text-xs text-muted">
                Note: Room delivery enquiries are handled directly with the
                seller and do not create an automatic confirmed order on the
                storefront.
              </p>
            </div>
          )}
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
                <span>Delivery Option</span>
                <span className="font-semibold text-foreground">
                  {effectiveDeliveryMethod === 'room_delivery'
                    ? 'ROOM DELIVERY (SELLER CONTACT)'
                    : 'SELF PICKUP'}
                </span>
              </li>
              <li className="flex items-center justify-between text-xs text-muted">
                <span>Payment</span>
                <span className="font-semibold text-foreground">
                  {effectiveDeliveryMethod === 'room_delivery'
                    ? 'Arrange directly with seller'
                    : 'CASH AT PICKUP'}
                </span>
              </li>
              <li className="flex items-center justify-between border-t border-border-subtle pt-3 font-bold text-foreground">
                <span>Total Amount</span>
                <span className="font-mono text-foreground tabular-nums">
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
