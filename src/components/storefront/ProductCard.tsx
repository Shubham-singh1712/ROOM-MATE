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
    <Card className="group flex flex-col overflow-hidden transition-all duration-200 hover:border-accent/45">
      <Link
        href={`/product/${product.id}`}
        className="relative block aspect-square w-full overflow-hidden bg-[#1e1e1e]"
      >
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">
            <Package className="h-12 w-12 opacity-40" aria-hidden="true" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <Badge tone={orderable ? 'success' : 'danger'}>
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                orderable ? 'bg-emerald-400' : 'bg-red-400'
              }`}
              aria-hidden="true"
            />
            {stockLabel}
          </Badge>
        </div>
        {product.isPopular ? (
          <div className="absolute right-3 top-3">
            <Badge tone="accent">Popular</Badge>
          </div>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/product/${product.id}`}
              className="min-w-0 break-words text-base font-semibold text-foreground transition-colors hover:text-accent"
            >
              {product.name}
            </Link>
            <span className="shrink-0 font-mono text-base font-bold text-accent tabular-nums">
              {formatInr(product.priceInr)}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted">{product.unitLabel}</p>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                orderable ? 'text-emerald-400' : 'text-red-400'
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
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">
            {product.description || 'Fresh hostel store item.'}
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-border-subtle">
          {!canOrder ? (
            <Button variant="secondary" className="w-full" disabled>
              {!orderable ? 'Sold Out' : 'Shop Currently Closed'}
            </Button>
          ) : quantity === 0 ? (
            <Button
              onClick={() => addItem(product, 1)}
              className="w-full"
              aria-label={`Add ${product.name} to cart`}
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>Add to Cart</span>
            </Button>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-accent/40 bg-[#1b1b1b] p-1">
              <button
                type="button"
                onClick={() => updateQuantity(product.id, quantity - 1)}
                aria-label={`Decrease ${product.name} quantity`}
                className="flex h-8 w-9 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-white/10 cursor-pointer"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="font-mono text-sm font-bold text-accent tabular-nums">
                {quantity} in cart
              </span>
              <button
                type="button"
                disabled={quantity >= maxQty}
                onClick={() => updateQuantity(product.id, quantity + 1)}
                aria-label={`Increase ${product.name} quantity`}
                className="flex h-8 w-9 items-center justify-center rounded-lg bg-accent text-[#151515] transition-colors hover:bg-accent-hover cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
