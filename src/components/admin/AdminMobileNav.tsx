'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Volume2,
  VolumeX,
  X,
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

export function AdminMobileNav() {
  const pathname = usePathname();
  const { shop, pendingCount, isMuted, toggleMute, source, logout } =
    useAdminShop();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-2 border-b border-border-subtle bg-[#151515]/95 px-4 backdrop-blur-md">
        <BrandLogo href="/admin" subtitle="Seller Portal" />
        <div className="flex shrink-0 items-center gap-2">
          <ShopStatusBadge isOpen={shop.isOpen} compact />
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute order alerts' : 'Mute order alerts'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-surface text-foreground cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-muted" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-accent" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close seller menu' : 'Open seller menu'}
            aria-expanded={menuOpen}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-surface text-foreground cursor-pointer"
          >
            {menuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {menuOpen ? (
        <nav
          aria-label="Mobile seller drawer"
          className="border-b border-border-subtle bg-surface px-4 py-3 space-y-1"
        >
          {ADMIN_NAV_ITEMS.map((item) => {
            const isActive =
              item.href === '/admin'
                ? pathname === '/admin'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={cn(
                  'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium',
                  isActive
                    ? 'bg-accent text-[#151515] font-semibold'
                    : 'text-muted hover:text-foreground'
                )}
              >
                <span className="flex items-center gap-3">
                  {renderAdminIcon(item.iconName)}
                  <span>{item.label}</span>
                </span>
                {item.href === '/admin/orders' && pendingCount > 0 ? (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#151515]">
                    {pendingCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <Link
            href="/"
            prefetch={false}
            onClick={() => setMenuOpen(false)}
            className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium text-muted hover:text-foreground border-t border-border-subtle mt-2 pt-3"
          >
            <span>Open Customer Storefront</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          {source === 'supabase' ? (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void logout();
              }}
              className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium text-red-400 hover:bg-red-500/10 cursor-pointer"
            >
              <span>Sign Out</span>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </nav>
      ) : null}

      <nav
        aria-label="Mobile seller quick tabs"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border-subtle bg-[#151515]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5">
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
                  'relative flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors',
                  isActive ? 'text-accent' : 'text-muted hover:text-foreground'
                )}
              >
                <span className="relative">
                  {renderAdminIcon(item.iconName)}
                  {item.href === '/admin/orders' && pendingCount > 0 ? (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold text-[#151515]">
                      {pendingCount}
                    </span>
                  ) : null}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
