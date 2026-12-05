'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Radar, ShoppingBag } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ShopStatusBadge } from '@/components/shared/ShopStatusBadge';
import { useStorefront } from '@/components/storefront/StorefrontProvider';
import { useCart } from '@/hooks/useCart';
import { formatInr } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';

export function StorefrontHeader() {
  const pathname = usePathname();
  const { totalItems, subtotalInr, isHydrated } = useCart();
  const { shop } = useStorefront();

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-[#F6F3EC]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLogo />
        </div>

        <nav
          aria-label="Primary customer navigation"
          className="hidden md:flex items-center gap-1.5"
        >
          <Link
            href="/"
            className={cn(
              'rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
              pathname === '/'
                ? 'bg-surface text-foreground font-semibold'
                : 'text-muted hover:text-foreground hover:bg-surface/60'
            )}
          >
            Storefront
          </Link>
          <Link
            href="/track/rm-night-104"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
              pathname.startsWith('/track')
                ? 'bg-surface text-foreground font-semibold'
                : 'text-muted hover:text-foreground hover:bg-surface/60'
            )}
          >
            <Radar className="h-4 w-4" aria-hidden="true" />
            Track Order
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          {shop ? (
            <>
              <div className="hidden sm:block">
                <ShopStatusBadge
                  isOpen={shop.isOpen}
                  openingHours={shop.openingHours}
                />
              </div>
              <div className="sm:hidden">
                <ShopStatusBadge isOpen={shop.isOpen} compact />
              </div>
            </>
          ) : null}

          <Link
            href="/cart"
            aria-label={`Shopping cart with ${isHydrated ? totalItems : 0} items`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-subtle bg-card px-3.5 text-sm font-medium text-foreground shadow-[0_1px_2px_rgba(36,36,36,0.05)] transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ShoppingBag className="h-4 w-4 text-foreground" aria-hidden="true" />
            <span className="hidden sm:inline font-semibold">Cart</span>
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 font-mono text-xs font-bold text-[#242424]">
              {isHydrated ? totalItems : 0}
            </span>
            {isHydrated && totalItems > 0 ? (
              <span className="hidden lg:inline font-mono text-xs font-medium text-muted">
                {formatInr(subtotalInr)}
              </span>
            ) : null}
          </Link>
        </div>
      </div>
    </header>
  );
}
