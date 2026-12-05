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
      <div className="rounded-3xl border border-border-subtle bg-card p-6 shadow-[0_2px_12px_rgba(36,36,36,0.04)] sm:p-8">
        <div className="grid gap-6 lg:grid-cols-[1.35fr_0.9fr] lg:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <ShopStatusBadge
                isOpen={shop.isOpen}
                openingHours={shop.openingHours}
              />
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-0.5 text-xs font-medium text-foreground">
                <Store className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                <span className="truncate">{shop.name}</span>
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

              <div className="min-w-0 flex-1 space-y-2.5">
                <h1 className="break-words text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.5rem] lg:leading-[1.12]">
                  Midnight cravings?
                  <br />
                  <span className="inline-block rounded-lg bg-accent/55 px-2 py-0.5 text-foreground">
                    We&apos;ve got you.
                  </span>
                </h1>
                <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-[15px]">
                  Your hostel&apos;s little convenience store. Everything you
                  need, just a few steps away.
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

          <div className="space-y-3.5 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Store Info
              </span>
              <span className="rounded-full bg-card px-2.5 py-0.5 text-[11px] font-semibold text-foreground border border-border-subtle">
                Cash on Pickup / Delivery
              </span>
            </div>

            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs text-muted">Opening Hours</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                  <span className="truncate">{shop.openingHours}</span>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted">Pickup Location</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                  <span className="truncate">{shop.address ?? shop.locationLabel}</span>
                </dd>
              </div>
              {shop.contactPhone ? (
                <div className="min-w-0 sm:col-span-2">
                  <dt className="text-xs text-muted">Store Contact</dt>
                  <dd className="mt-1 flex items-center gap-1.5 font-mono text-xs font-medium text-foreground">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                    <span>{shop.contactPhone}</span>
                  </dd>
                </div>
              ) : null}
            </dl>

            {shop.announcement ? (
              <div className="rounded-xl border border-accent/55 bg-accent/20 p-3">
                <div className="flex items-start gap-2">
                  <Megaphone
                    className="mt-0.5 h-4 w-4 shrink-0 text-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
                      Store Notice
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
          className="flex flex-col gap-3 rounded-2xl border border-danger/30 bg-danger/8 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <DoorClosed
              className="mt-0.5 h-5 w-5 shrink-0 text-danger"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-danger">
                CLOSED — {shop.name} is currently not taking orders
              </p>
              <p className="mt-0.5 text-xs text-foreground/85">
                You can browse the catalogue below and track existing orders.
                Ordering reopens during {shop.openingHours}.
              </p>
            </div>
          </div>
          <Link href="/track/rm-night-104" className="shrink-0">
            <Button variant="outline" size="sm">
              Track Existing Order
            </Button>
          </Link>
        </div>
      ) : null}
    </section>
  );
}
