'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAdminShop } from '@/components/admin/AdminProvider';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ShopStatusBadge } from '@/components/shared/ShopStatusBadge';
import { ADMIN_NAV_ITEMS, type NavItem } from '@/config/navigation';
import { cn } from '@/lib/utils/cn';

function renderAdminIcon(iconName: NavItem['iconName']) {
  const cls = 'h-4 w-4 shrink-0';
  switch (iconName) {
    case 'package':
      return <Package className={cls} aria-hidden="true" />;
    case 'clipboard-list':
      return <ClipboardList className={cls} aria-hidden="true" />;
    case 'settings':
      return <Settings className={cls} aria-hidden="true" />;
    case 'layout-dashboard':
    default:
      return <LayoutDashboard className={cls} aria-hidden="true" />;
  }
}

export function AdminSidebar() {
  const pathname = usePathname();
  const {
    shop,
    userEmail,
    pendingCount,
    isMuted,
    toggleMute,
    source,
    logout,
  } = useAdminShop();

  return (
    <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-border-subtle bg-[#151515]">
      <div className="flex h-16 items-center justify-between border-b border-border-subtle px-5">
        <BrandLogo href="/admin" subtitle="Seller Portal" />
      </div>

      <div className="px-4 py-4">
        <div className="rounded-xl border border-border-subtle bg-surface p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Active Shop
            </span>
            <ShopStatusBadge isOpen={shop.isOpen} compact />
          </div>
          <p className="text-sm font-semibold text-foreground truncate">
            {shop.hostelName}
          </p>
          <p className="text-xs text-muted truncate">
            {userEmail ?? shop.locationLabel}
          </p>
        </div>
      </div>

      <nav aria-label="Seller sidebar navigation" className="flex-1 space-y-1 px-3">
        {ADMIN_NAV_ITEMS.map((item) => {
          const isActive =
            item.href === '/admin'
              ? pathname === '/admin'
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-accent text-[#151515] font-semibold'
                  : 'text-muted hover:bg-surface hover:text-foreground'
              )}
            >
              <span className="flex items-center gap-3">
                {renderAdminIcon(item.iconName)}
                <span>{item.label}</span>
              </span>
              {item.href === '/admin/orders' && pendingCount > 0 ? (
                <span
                  className={cn(
                    'inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[11px] font-bold',
                    isActive
                      ? 'bg-[#151515] text-accent'
                      : 'bg-accent text-[#151515]'
                  )}
                >
                  {pendingCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border-subtle p-3 space-y-1">
        <button
          type="button"
          onClick={toggleMute}
          className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium text-muted transition-colors hover:bg-surface hover:text-foreground cursor-pointer"
        >
          <span>{isMuted ? 'Order Alerts Muted' : 'Order Sound On'}</span>
          {isMuted ? (
            <VolumeX className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
          ) : (
            <Volume2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          )}
        </button>

        <Link
          href="/"
          prefetch={false}
          className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          <span>View Customer Storefront</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>

        {source === 'supabase' ? (
          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10 cursor-pointer"
          >
            <span>Sign Out</span>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <Link
            href="/admin/login"
            className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            <span>Seller Auth Screen</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
    </aside>
  );
}
