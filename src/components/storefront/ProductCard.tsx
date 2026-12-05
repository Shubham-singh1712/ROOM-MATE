'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Minus, Package, Plus, ShoppingBag } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useCart } from '@/hooks/useCart';
import {
  formatStockLabel,
  getMaxOrderableQuantity,
  isProductOrderable,
} from '@/lib/orders/workflow';
import { formatInr } from '@/lib/utils/format';
import type { Product } from '@/types';

interface ProductCardProps {
  product: Product;
  shopIsOpen: boolean;
}

export function ProductCard({ product, shopIsOpen }: ProductCardProps) {
  const { addItem, updateQuantity, getItemQuantity, isHydrated } = useCart();
  const quantity = isHydrated ? getItemQuantity(product.id) : 0;
  const orderable = isProductOrderable(product);
  const stockLabel = formatStockLabel(product);
  const maxQty = getMaxOrderableQuantity(product);
  const canOrder = shopIsOpen && orderable;

  return (
    <Card className="group flex flex-col overflow-hidden transition-colors duration-200 hover:border-accent/55">
      <Link
        href={`/product/${product.id}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-surface"
      >
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className={`object-cover object-center transition-transform duration-300 group-hover:scale-[1.03] ${
              !orderable ? 'opacity-55 grayscale-[30%]' : ''
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">
            <Package className="h-10 w-10 opacity-45" aria-hidden="true" />
          </div>
        )}

        {product.isPopular && orderable ? (
          <div className="absolute left-3 top-3">
            <Badge tone="accent">Popular</Badge>
          </div>
        ) : null}

        {!orderable ? (
          <div className="absolute right-3 top-3">
            <Badge tone="danger">Sold Out</Badge>
          </div>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2.5">
            <Link
              href={`/product/${product.id}`}
              className="min-w-0 break-words text-[15px] font-semibold leading-snug text-foreground transition-colors hover:text-accent"
            >
              {product.name}
            </Link>
            <span className="shrink-0 font-mono text-lg font-bold leading-tight text-accent tabular-nums">
              {formatInr(product.priceInr)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted">
              {product.unitLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                orderable
                  ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                  : 'border-red-500/35 bg-red-500/15 text-red-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  orderable ? 'bg-emerald-400' : 'bg-red-400'
                }`}
                aria-hidden="true"
              />
              {stockLabel}
            </span>
          </div>

          {product.description ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-muted">
              {product.description}
            </p>
          ) : null}
        </div>

        <div className="mt-3.5 border-t border-border-subtle pt-3">
          {!canOrder ? (
            <Button
              variant="secondary"
              size="md"
              className="w-full"
              disabled
            >
              {!orderable ? 'Sold Out' : 'Store Closed'}
            </Button>
          ) : quantity === 0 ? (
            <Button
              size="md"
              onClick={() => addItem(product, 1)}
              className="w-full"
              aria-label={`Add ${product.name} to cart`}
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>Add to Cart</span>
            </Button>
          ) : (
            <div className="flex h-10 items-center justify-between rounded-xl border border-accent/45 bg-surface px-1">
              <button
                type="button"
                onClick={() => updateQuantity(product.id, quantity - 1)}
                aria-label={`Decrease ${product.name} quantity`}
                className="flex h-8 w-9 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-surface-elevated cursor-pointer"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="font-mono text-xs font-bold text-accent tabular-nums">
                {quantity} in cart
              </span>
              <button
                type="button"
                disabled={quantity >= maxQty}
                onClick={() => updateQuantity(product.id, quantity + 1)}
                aria-label={`Increase ${product.name} quantity`}
                className="flex h-8 w-9 items-center justify-center rounded-lg bg-accent text-[#202020] transition-colors hover:bg-accent-hover cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
