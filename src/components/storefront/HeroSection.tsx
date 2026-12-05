'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowDown,
  Clock,
  MapPin,
  Megaphone,
  Phone,
  Sparkles,
  Store,
} from 'lucide-react';
import { ShopStatusBadge } from '@/components/shared/ShopStatusBadge';
import { Button } from '@/components/ui/Button';
import type { Shop } from '@/types';

interface HeroSectionProps {
  shop: Shop;
  availableCount: number;
}

export function HeroSection({ shop, availableCount }: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-border-subtle bg-surface p-6 sm:p-8 lg:p-10">
      <div className="grid gap-8 lg:grid-cols-[1.35fr_0.85fr] lg:items-center">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <ShopStatusBadge
              isOpen={shop.isOpen}
              openingHours={shop.openingHours}
            />
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border-subtle bg-[#1b1b1b] px-3 py-0.5 text-xs text-muted">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span className="truncate">{shop.address ?? shop.locationLabel}</span>
            </span>
          </div>

          <div className="flex items-start gap-4">
            {shop.logoUrl ? (
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-border-subtle bg-[#1b1b1b] sm:h-16 sm:w-16">
                <Image
                  src={shop.logoUrl}
                  alt={`${shop.name} logo`}
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-border-subtle bg-[#1b1b1b] text-accent">
                <Store className="h-6 w-6" aria-hidden="true" />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-2">
              <h1 className="break-words text-2xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.5rem] lg:leading-[1.12]">
                {shop.name} —{' '}
                <span className="text-accent">midnight made convenient.</span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                {shop.description ||
                  `Browse live stock from ${shop.address ?? shop.locationLabel}, order cash at pickup without creating an account, and track your order with a private link.`}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
            <a href="#catalog" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto">
                <span>Browse {availableCount} Available Items</span>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </Button>
            </a>
            <Link href="/cart" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto">
                View Cart
              </Button>
            </Link>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-border-subtle bg-[#1b1b1b] p-5">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Store Snapshot
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Cash at Pickup
            </span>
          </div>

          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs text-muted">Night Hours</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
                <Clock className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span className="truncate">{shop.openingHours}</span>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-muted">Pickup Point</dt>
              <dd className="mt-1 font-semibold text-foreground truncate">
                {shop.address ?? shop.locationLabel}
              </dd>
            </div>
            {shop.contactPhone ? (
              <div className="min-w-0 sm:col-span-2">
                <dt className="text-xs text-muted">Seller Contact</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-mono text-xs text-foreground">
                  <Phone className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  {shop.contactPhone}
                </dd>
              </div>
            ) : null}
          </dl>

          {shop.announcement ? (
            <div className="rounded-xl border border-accent/25 bg-accent/8 p-3.5">
              <div className="flex items-start gap-2.5">
                <Megaphone
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                    Shop Announcement
                  </p>
                  <p className="text-xs leading-relaxed text-foreground/90">
                    {shop.announcement}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
