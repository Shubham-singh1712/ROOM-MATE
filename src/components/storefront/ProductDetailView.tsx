'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Clock, Minus, Package, Plus, ShoppingBag } from 'lucide-react';
import { SampleDataNotice } from '@/components/shared/SampleDataNotice';
import { useStorefront } from '@/components/storefront/StorefrontProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { useCart } from '@/hooks/useCart';
import {
  getMaxOrderableQuantity,
  isProductOrderable,
} from '@/lib/orders/workflow';
import { formatInr } from '@/lib/utils/format';

interface ProductDetailViewProps {
  productId: string;
}

export function ProductDetailView({ productId }: ProductDetailViewProps) {
  const { shops, shop: defaultShop, products, source } = useStorefront();
  const { addItem, updateQuantity, getItemQuantity, isHydrated } = useCart();

  const product = products.find(
    (item) => item.id === productId || item.slug === productId
  );
  const shop =
    (product ? shops.find((s) => s.id === product.shopId) : null) ??
    defaultShop;

  if (!shop || !product) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
        title="Product not found"
        description="This item may have been removed or is not in the current catalog."
        action={
          <Link href="/">
            <Button>Back to Storefront</Button>
          </Link>
        }
      />
    );
  }

  const quantity = isHydrated ? getItemQuantity(product.id) : 0;
  const orderable = isProductOrderable(product);
  const maxQty = getMaxOrderableQuantity(product);
  const canOrder = shop.isOpen && orderable;

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Storefront
      </Link>

      <Card className="overflow-hidden p-5 sm:p-8">
        <div className="grid gap-8 md:grid-cols-2 md:items-center">
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-border-subtle bg-[#1d1d1d]">
            {product.imageUrl ? (
              <Image
                src={product.imageUrl}
                alt={product.name}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
                priority
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted">
                <Package className="h-16 w-16 opacity-40" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral" className="capitalize">
                {product.category}
              </Badge>
              <Badge tone={orderable ? 'success' : 'danger'}>
                {orderable ? 'In Stock' : 'Sold Out'}
              </Badge>
              {orderable && product.stockQuantity !== null ? (
                <Badge tone="warning">
                  {product.stockQuantity} left in stock
                </Badge>
              ) : null}
            </div>

            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {product.name}
              </h1>
              <p className="mt-1 text-sm text-muted">{product.unitLabel}</p>
            </div>

            <p className="font-mono text-3xl font-bold text-accent tabular-nums">
              {formatInr(product.priceInr)}
            </p>

            <p className="text-sm leading-relaxed text-muted">
              {product.description || 'Fresh hostel convenience item.'}
            </p>

            <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-[#1b1b1b] px-3.5 py-2.5 text-xs text-muted">
              <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                Pickup from {shop.hostelName} ({shop.locationLabel})
              </span>
            </div>

            <div className="pt-2 flex flex-col gap-3 sm:flex-row">
              {!canOrder ? (
                <Button size="lg" variant="secondary" className="w-full" disabled>
                  {!orderable ? 'Sold Out' : 'Shop Currently Closed'}
                </Button>
              ) : quantity === 0 ? (
                <Button
                  size="lg"
                  className="w-full sm:flex-1"
                  onClick={() => addItem(product, 1)}
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  Add to Cart — {formatInr(product.priceInr)}
                </Button>
              ) : (
                <div className="flex flex-1 items-center justify-between rounded-xl border border-accent/40 bg-[#1b1b1b] p-1.5">
                  <button
                    type="button"
                    onClick={() => updateQuantity(product.id, quantity - 1)}
                    aria-label="Decrease quantity"
                    className="flex h-9 w-11 items-center justify-center rounded-lg text-foreground hover:bg-white/10 cursor-pointer"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="font-mono text-sm font-bold text-accent">
                    {quantity} in cart
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= maxQty}
                    onClick={() => updateQuantity(product.id, quantity + 1)}
                    aria-label="Increase quantity"
                    className="flex h-9 w-11 items-center justify-center rounded-lg bg-accent text-[#151515] hover:bg-accent-hover cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              <Link href="/cart" className="sm:w-auto">
                <Button size="lg" variant="outline" className="w-full">
                  View Cart
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </Card>

      {source === 'sample' ? (
        <SampleDataNotice
          label="Product Preview — Sample Catalog"
          description="Product metadata and availability shown here come from local demonstration data until Supabase credentials are configured."
        />
      ) : null}
    </div>
  );
}
