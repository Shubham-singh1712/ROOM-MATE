'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { SampleDataNotice } from '@/components/shared/SampleDataNotice';
import { useStorefront } from '@/components/storefront/StorefrontProvider';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { useCart } from '@/hooks/useCart';
import {
  formatStockLabel,
  getMaxOrderableQuantity,
  ROOM_DELIVERY_MIN_SUBTOTAL_INR,
} from '@/lib/orders/workflow';
import { formatInr } from '@/lib/utils/format';
import type { CartItem } from '@/types';

export default function CartPage() {
  const {
    shopId: cartShopId,
    items,
    totalItems,
    subtotalInr,
    deliveryMethod,
    isRoomDeliveryAllowed,
    deliveryNotice,
    isHydrated,
    updateQuantity,
    removeItem,
    replaceItems,
    clearCart,
    setDeliveryMethod,
    clearDeliveryNotice,
  } = useCart();
  const { shops, shop: defaultShop, source } = useStorefront();
  const shop = shops.find((s) => s.id === cartShopId) ?? defaultShop;
  const [cartWarnings, setCartWarnings] = useState<string[]>([]);
  const [isValidating, setIsValidating] = useState(false);

  useEffect(() => {
    if (!isHydrated || source !== 'supabase' || !shop?.id || items.length === 0) {
      return;
    }

    let cancelled = false;
    const validate = async () => {
      setIsValidating(true);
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
          setCartWarnings(data.issues);
          if (Array.isArray(data.validItems)) {
            replaceItems(data.validItems);
          }
        }
      } catch {
        // Ignore transient offline revalidation failures on mount
      } finally {
        if (!cancelled) setIsValidating(false);
      }
    };

    void validate();
    return () => {
      cancelled = true;
    };
    // Run on hydration or shop change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, source, shop?.id]);

  if (!isHydrated) {
    return (
      <Card className="p-8 text-sm text-muted">Loading your cart...</Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Continue Shopping
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            Your Cart
          </h1>
          <p className="text-sm text-muted">
            {totalItems} {totalItems === 1 ? 'item' : 'items'} from{' '}
            {shop?.hostelName ?? 'ROOMMART'}
          </p>
        </div>

        {items.length > 0 ? (
          <Button variant="ghost" size="sm" onClick={clearCart}>
            Clear Cart
          </Button>
        ) : null}
      </div>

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

      {cartWarnings.length > 0 ? (
        <div
          role="status"
          className="rounded-xl border border-accent/60 bg-accent/20 p-4 text-xs text-foreground space-y-1.5"
        >
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Cart updated based on live store availability</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-foreground/85">
            {cartWarnings.map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {shop && !shop.isOpen ? (
        <div
          role="status"
          className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-xs text-foreground"
        >
          <span className="font-semibold text-danger">{shop.hostelName} is currently closed.</span>{' '}
          You can keep items saved in your cart and place your order once the store reopens.
        </div>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
          title="Your midnight cart is empty"
          description="Add Maggi, Lays, Oreo, Coca-Cola, or other hostel essentials from the storefront."
          action={
            <Link href="/">
              <Button>Browse Storefront</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.45fr_0.9fr] lg:items-start">
          <div className="space-y-3">
            {items.map(({ product, quantity }) => {
              const maxQty = getMaxOrderableQuantity(product);
              return (
                <Card
                  key={product.id}
                  className="flex items-center gap-4 p-4 transition-colors hover:border-foreground/25"
                >
                  <Link
                    href={`/product/${product.id}`}
                    className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-surface"
                  >
                    {product.imageUrl ? (
                      <Image
                        src={product.imageUrl}
                        alt={product.name}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted">
                        <Package
                          className="h-6 w-6 opacity-40"
                          aria-hidden="true"
                        />
                      </div>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/product/${product.id}`}
                        className="truncate text-sm font-semibold text-foreground hover:text-muted sm:text-base"
                      >
                        {product.name}
                      </Link>
                      <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                        {formatInr(product.priceInr * quantity)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatInr(product.priceInr)} each • {product.unitLabel} •{' '}
                      <span className="font-medium text-success">
                        {formatStockLabel(product)}
                      </span>
                    </p>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-border-subtle bg-surface p-0.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, quantity - 1)}
                          aria-label={`Decrease ${product.name} quantity`}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-foreground hover:bg-card cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-7 text-center font-mono text-xs font-semibold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          disabled={quantity >= maxQty}
                          onClick={() => updateQuantity(product.id, quantity + 1)}
                          aria-label={`Increase ${product.name} quantity`}
                          className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-[#242424] hover:bg-accent-hover cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="inline-flex items-center gap-1 text-xs text-muted transition-colors hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="space-y-4 p-5 sm:p-6">
            <h2 className="text-base font-semibold text-foreground">
              Order Summary
            </h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between text-muted">
                <dt>Items ({totalItems})</dt>
                <dd className="font-mono text-foreground tabular-nums">
                  {formatInr(subtotalInr)}
                </dd>
              </div>
              <div className="flex justify-between text-muted">
                <dt>Payment Method</dt>
                <dd className="font-medium text-foreground">Cash at Pickup</dd>
              </div>
              <div className="flex justify-between border-t border-border-subtle pt-3 text-base font-bold text-foreground">
                <dt>Total</dt>
                <dd className="font-mono text-foreground tabular-nums">
                  {formatInr(subtotalInr)}
                </dd>
              </div>
            </dl>

            <div className="space-y-2 rounded-xl border border-border-subtle bg-surface p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">
                  Delivery Eligibility
                </span>
                <span
                  className={
                    isRoomDeliveryAllowed
                      ? 'font-semibold text-success'
                      : 'font-semibold text-muted'
                  }
                >
                  {isRoomDeliveryAllowed ? 'Room Delivery Unlocked' : 'Self Pickup Only'}
                </span>
              </div>

              {isRoomDeliveryAllowed ? (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('self_pickup')}
                    className={`rounded-lg border px-2.5 py-2 text-center font-semibold transition-colors cursor-pointer ${
                      deliveryMethod === 'self_pickup'
                        ? 'border-accent bg-accent text-[#242424]'
                        : 'border-border-subtle bg-card text-muted hover:text-foreground'
                    }`}
                  >
                    Self Pickup
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('room_delivery')}
                    className={`rounded-lg border px-2.5 py-2 text-center font-semibold transition-colors cursor-pointer ${
                      deliveryMethod === 'room_delivery'
                        ? 'border-accent bg-accent text-[#242424]'
                        : 'border-border-subtle bg-card text-muted hover:text-foreground'
                    }`}
                  >
                    Room Delivery (Contact Seller)
                  </button>
                </div>
              ) : (
                <p className="leading-relaxed text-muted">
                  Room delivery is available only for orders strictly above ₹
                  {ROOM_DELIVERY_MIN_SUBTOTAL_INR}. Add{' '}
                  <span className="font-semibold text-foreground">
                    {formatInr(Math.max(1, ROOM_DELIVERY_MIN_SUBTOTAL_INR + 1 - subtotalInr))}
                  </span>{' '}
                  more to unlock room delivery.
                </p>
              )}
            </div>

            <Link href="/checkout" className="block">
              <Button
                size="lg"
                className="w-full"
                disabled={!shop?.isOpen || isValidating}
              >
                <span>
                  {isValidating
                    ? 'Verifying Stock...'
                    : shop?.isOpen
                      ? 'Proceed to Checkout'
                      : 'Shop Currently Closed'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>

            {source === 'sample' ? (
              <SampleDataNotice
                label="Local Cart State"
                description="Live checkout activates once Supabase credentials are configured in .env.local."
              />
            ) : null}
          </Card>
        </div>
      )}
    </div>
  );
}
