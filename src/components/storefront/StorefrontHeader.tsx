'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Radar, ShoppingBag } from 'lucide-react';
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
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-[#151515]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <BrandLogo />
          {shop ? (
            <div className="hidden sm:block">
              <ShopStatusBadge
                isOpen={shop.isOpen}
                openingHours={shop.openingHours}
              />
            </div>
          ) : null}
        </div>

        <nav
          aria-label="Primary customer navigation"
          className="hidden md:flex items-center gap-1"
        >
          <Link
            href="/"
            className={cn(
              'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              pathname === '/'
                ? 'bg-white/8 text-foreground'
                : 'text-muted hover:text-foreground hover:bg-white/5'
            )}
          >
            Storefront
          </Link>
          <Link
            href="/track/rm-night-104"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              pathname.startsWith('/track')
                ? 'bg-white/8 text-foreground'
                : 'text-muted hover:text-foreground hover:bg-white/5'
            )}
          >
            <Radar className="h-4 w-4" aria-hidden="true" />
            Track Order
          </Link>
          <Link
            href="/admin"
            prefetch={false}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              pathname.startsWith('/admin')
                ? 'bg-white/8 text-foreground'
                : 'text-muted hover:text-foreground hover:bg-white/5'
            )}
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            Seller Portal
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          {shop ? (
            <div className="sm:hidden">
              <ShopStatusBadge isOpen={shop.isOpen} compact />
            </div>
          ) : null}

          <Link
            href="/cart"
            aria-label={`Shopping cart with ${isHydrated ? totalItems : 0} items`}
            className="inline-flex h-10 items-center gap-2.5 rounded-xl border border-border-subtle bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
          >
            <ShoppingBag className="h-4 w-4 text-accent" aria-hidden="true" />
            <span className="hidden sm:inline">Cart</span>
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 font-mono text-xs font-bold text-[#151515]">
              {isHydrated ? totalItems : 0}
            </span>
            {isHydrated && totalItems > 0 ? (
              <span className="hidden lg:inline font-mono text-xs text-muted">
                {formatInr(subtotalInr)}
              </span>
            ) : null}
          </Link>
        </div>
      </div>
    </header>
  );
}
