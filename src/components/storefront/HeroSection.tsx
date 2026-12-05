'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowDown,
  Clock,
  DoorClosed,
  MapPin,
  Megaphone,
  Phone,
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
    <section className="space-y-4">
      <div className="rounded-3xl border border-border-subtle bg-card p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-[1.4fr_0.85fr] lg:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <ShopStatusBadge
                isOpen={shop.isOpen}
                openingHours={shop.openingHours}
              />
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-0.5 text-xs font-medium text-foreground/90">
                <Store className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                <span className="truncate">{shop.name}</span>
              </span>
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-0.5 text-xs text-muted">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                <span className="truncate">{shop.address ?? shop.locationLabel}</span>
              </span>
            </div>

            <div className="flex items-start gap-3.5">
              {shop.logoUrl ? (
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-border-subtle bg-surface sm:h-14 sm:w-14">
                  <Image
                    src={shop.logoUrl}
                    alt={`${shop.name} logo`}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </div>
              ) : null}

              <div className="min-w-0 flex-1 space-y-2">
                <h1 className="break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-[2.15rem] lg:leading-[1.15]">
                  Late-night cravings?{' '}
                  <span className="text-accent">We&apos;ve got you.</span>
                </h1>
                <p className="max-w-xl text-sm leading-relaxed text-muted">
                  Your hostel&apos;s little convenience store. Browse what&apos;s
                  available and order without leaving your room.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <a href="#catalog" className="w-full sm:w-auto">
                <Button size="md" className="w-full sm:w-auto">
                  <span>Browse {availableCount} Available Items</span>
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </Button>
              </a>
              <Link href="/cart" className="w-full sm:w-auto">
                <Button variant="outline" size="md" className="w-full sm:w-auto">
                  View Cart
                </Button>
              </Link>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Store Details
              </span>
              <span className="text-xs font-semibold text-accent">
                Cash at Pickup / Delivery
              </span>
            </div>

            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs text-muted">Night Hours</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                  <span className="truncate">{shop.openingHours}</span>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted">Pickup Point</dt>
                <dd className="mt-1 truncate font-semibold text-foreground">
                  {shop.address ?? shop.locationLabel}
                </dd>
              </div>
              {shop.contactPhone ? (
                <div className="min-w-0 sm:col-span-2">
                  <dt className="text-xs text-muted">Store Contact</dt>
                  <dd className="mt-1 flex items-center gap-1.5 font-mono text-xs text-foreground">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                    <span>{shop.contactPhone}</span>
                  </dd>
                </div>
              ) : null}
            </dl>

            {shop.announcement ? (
              <div className="rounded-xl border border-accent/30 bg-accent/10 p-3">
                <div className="flex items-start gap-2">
                  <Megaphone
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                      Store Announcement
                    </p>
                    <p className="text-xs leading-relaxed text-foreground">
                      {shop.announcement}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {!shop.isOpen ? (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-2xl border border-red-500/35 bg-red-500/12 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <DoorClosed
              className="mt-0.5 h-5 w-5 shrink-0 text-red-300"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-red-200">
                {shop.name} is currently closed
              </p>
              <p className="text-xs text-red-200/85">
                You can browse available items below, and existing order tracking
                links remain active. Ordering reopens during {shop.openingHours}.
              </p>
            </div>
          </div>
          <Link href="/track/rm-night-104" className="shrink-0">
            <Button variant="secondary" size="sm">
              Track Existing Order
            </Button>
          </Link>
        </div>
      ) : null}
    </section>
  );
}
