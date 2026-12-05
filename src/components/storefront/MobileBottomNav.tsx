'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Radar,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { CUSTOMER_NAV_ITEMS, type NavItem } from '@/config/navigation';
import { useCart } from '@/hooks/useCart';
import { cn } from '@/lib/utils/cn';

function renderNavIcon(iconName: NavItem['iconName']) {
  const cls = 'h-5 w-5';
  switch (iconName) {
    case 'store':
      return <Store className={cls} aria-hidden="true" />;
    case 'shopping-bag':
      return <ShoppingBag className={cls} aria-hidden="true" />;
    case 'radar':
      return <Radar className={cls} aria-hidden="true" />;
    case 'layout-dashboard':
    default:
      return <LayoutDashboard className={cls} aria-hidden="true" />;
  }
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const { totalItems, isHydrated } = useCart();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border-subtle bg-[#151515]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5">
        {CUSTOMER_NAV_ITEMS.map((item) => {
          const isActive =
            item.href === '/'
              ? pathname === '/' || pathname.startsWith('/product')
              : pathname.startsWith(item.href.split('/').slice(0, 2).join('/'));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'relative flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors',
                isActive ? 'text-accent' : 'text-muted hover:text-foreground'
              )}
            >
              <span className="relative">
                {renderNavIcon(item.iconName)}
                {item.iconName === 'shopping-bag' && isHydrated && totalItems > 0 ? (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold text-[#151515]">
                    {totalItems}
                  </span>
                ) : null}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
