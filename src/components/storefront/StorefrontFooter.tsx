'use client';

import Link from 'next/link';
import { Clock, MapPin, Phone } from 'lucide-react';
import { useStorefront } from '@/components/storefront/StorefrontProvider';
import { SITE_CONFIG } from '@/config/site';
import { PICKUP_INSTRUCTIONS } from '@/lib/orders/workflow';

export function StorefrontFooter() {
  const { shop } = useStorefront();

  return (
    <footer className="mt-auto border-t border-border-subtle bg-surface pb-20 md:pb-8">
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 text-xs text-muted sm:px-6">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <p className="text-sm font-bold tracking-wider text-foreground">
              {SITE_CONFIG.brandName}
            </p>
            <p className="text-xs leading-relaxed text-muted">
              {SITE_CONFIG.tagline} Hostel convenience ordering platform for
              late-night essentials.
            </p>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Store Hours &amp; Contact
            </p>
            <p className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
              <span>
                {shop?.openingHours ?? '9:00 PM – 3:00 AM'}
              </span>
            </p>
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
              <span>
                {shop ? `${shop.name} • ${shop.address ?? shop.locationLabel}` : 'Hostel Pickup Point'}
              </span>
            </p>
            {shop?.contactPhone ? (
              <p className="flex items-center gap-1.5 font-mono text-foreground">
                <Phone className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
                <span>{shop.contactPhone}</span>
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Pickup Instructions
            </p>
            <p className="leading-relaxed text-muted">{PICKUP_INSTRUCTIONS}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <span>
            © {new Date().getFullYear()} {SITE_CONFIG.brandName}
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/cart"
              className="font-medium text-foreground hover:underline transition-colors"
            >
              Cart
            </Link>
            <Link
              href="/track/rm-night-104"
              className="font-medium text-foreground hover:underline transition-colors"
            >
              Track Order
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
