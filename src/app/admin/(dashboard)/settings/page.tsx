'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import Image from 'next/image';
import {
  Check,
  Database,
  RotateCcw,
  Store,
  UploadCloud,
} from 'lucide-react';
import { useAdminShop } from '@/components/admin/AdminProvider';
import { ShopStatusControl } from '@/components/admin/ShopStatusControl';
import { SampleDataNotice } from '@/components/shared/SampleDataNotice';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useDemoShop } from '@/hooks/useShopDemoState';
import { getSupabasePublicEnv } from '@/lib/supabase/env';

export default function AdminSettingsPage() {
  const {
    shop,
    source,
    isMutating,
    actionError,
    clearActionError,
    updateShopSettings,
    uploadShopLogo,
  } = useAdminShop();
  const { resetDemoData } = useDemoShop();

  const [name, setName] = useState(shop.name);
  const [description, setDescription] = useState(shop.description ?? '');
  const [contactPhone, setContactPhone] = useState(shop.contactPhone ?? '');
  const [address, setAddress] = useState(shop.address ?? shop.locationLabel);
  const [openingHours, setOpeningHours] = useState(shop.openingHours);
  const [announcement, setAnnouncement] = useState(shop.announcement ?? '');
  const [isActive, setIsActive] = useState(shop.isActive);
  const [logoUrl, setLogoUrl] = useState<string | null>(shop.logoUrl);
  const [logoPath, setLogoPath] = useState<string | null>(shop.logoPath);
  const [logoNotice, setLogoNotice] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const supabaseEnv = getSupabasePublicEnv();

  const handleLogoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLogoNotice(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setLogoNotice('Logo must be JPEG, PNG, or WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoNotice('Logo must be 2 MB or smaller.');
      return;
    }

    const uploaded = await uploadShopLogo(file);
    if (uploaded) {
      setLogoUrl(uploaded.logoUrl);
      setLogoPath(uploaded.logoPath);
      setLogoNotice('Logo uploaded. Click "Save Shop Profile" to apply.');
    }
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const ok = await updateShopSettings({
      name: name.trim() || shop.name,
      description: description.trim() || null,
      contactPhone: contactPhone.trim() || null,
      address: address.trim() || null,
      openingHours: openingHours.trim() || shop.openingHours,
      announcement: announcement.trim() || null,
      isActive,
      logoUrl,
      logoPath,
    });

    if (ok) {
      setLogoNotice(null);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2500);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Store Settings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Edit your shop profile, logo, timings, announcements, and
            visibility.
          </p>
        </div>

        {source === 'sample' ? (
          <Button variant="ghost" size="sm" onClick={resetDemoData}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset Sample Data
          </Button>
        ) : null}
      </div>

      {source === 'sample' ? (
        <SampleDataNotice
          label="Local Settings Preview"
          description="Saving changes updates browser localStorage until Supabase credentials are configured in .env.local."
        />
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={clearActionError}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <ShopStatusControl />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-5 p-5 sm:p-6">
          <h2 className="text-base font-semibold text-foreground">
            Shop Profile &amp; Announcement
          </h2>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <span className="block text-xs font-medium uppercase tracking-wider text-muted">
                Shop Logo
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border-subtle bg-[#1b1b1b]">
                  {logoUrl ? (
                    <Image
                      src={logoUrl}
                      alt={`${name || shop.name} logo`}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  ) : (
                    <Store
                      className="h-6 w-6 text-muted opacity-50"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-[#1b1b1b] px-3.5 py-2 text-xs font-medium text-foreground hover:border-accent/60 cursor-pointer">
                      <UploadCloud
                        className="h-4 w-4 text-accent"
                        aria-hidden="true"
                      />
                      <span>{logoUrl ? 'Change Logo' : 'Upload Logo'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handleLogoChange(e)}
                        className="sr-only"
                        disabled={isMutating || source === 'sample'}
                      />
                    </label>
                    {logoUrl ? (
                      <button
                        type="button"
                        onClick={() => {
                          setLogoUrl(null);
                          setLogoPath(null);
                        }}
                        className="text-xs text-red-400 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                  {logoNotice ? (
                    <p className="text-xs text-accent">{logoNotice}</p>
                  ) : null}
                </div>
              </div>
            </div>

            <Input
              id="shop-name"
              label="Shop Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={isMutating}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="shop-description"
                className="block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Shop Description
              </label>
              <textarea
                id="shop-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isMutating}
                placeholder="Describe your hostel store and delivery wing..."
                className="w-full rounded-xl border border-border-subtle bg-[#1b1b1b] p-3.5 text-sm text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="shop-address"
                label="Room / Pickup Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Block C, Room 102"
                disabled={isMutating}
              />
              <Input
                id="shop-phone"
                label="Contact Phone"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="e.g. +91 98XXXXXXXX"
                disabled={isMutating}
              />
            </div>

            <Input
              id="opening-hours"
              label="Night Operating Hours"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              placeholder="e.g. 9:00 PM – 3:00 AM"
              disabled={isMutating}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="announcement-input"
                className="block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Live Store Announcement
              </label>
              <textarea
                id="announcement-input"
                rows={2}
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                disabled={isMutating}
                placeholder="Share restock alerts or pickup notes with students..."
                className="w-full rounded-xl border border-border-subtle bg-[#1b1b1b] p-3.5 text-sm text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-accent"
                disabled={isMutating}
              />
              <span>Publish shop on public storefront (`is_active`)</span>
            </label>

            <div className="flex items-center gap-3 pt-1">
              <Button type="submit" disabled={isMutating}>
                {savedNotice ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Saved
                  </>
                ) : isMutating ? (
                  'Saving...'
                ) : (
                  'Save Shop Profile'
                )}
              </Button>
            </div>
          </form>
        </Card>

        <Card className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">
              Supabase Integration Status
            </h2>
            <Badge tone={supabaseEnv.isConfigured ? 'success' : 'warning'}>
              {supabaseEnv.isConfigured ? 'Configured' : 'Awaiting Credentials'}
            </Badge>
          </div>

          <p className="text-sm leading-relaxed text-muted">
            PostgreSQL tables, RLS policies, Storage buckets (
            <code className="font-mono text-xs text-foreground">
              product-images
            </code>
            ,{' '}
            <code className="font-mono text-xs text-foreground">
              shop-logos
            </code>
            ), and Realtime subscriptions are wired to migrations{' '}
            <code className="font-mono text-xs text-foreground">0001–0003</code>
            .
          </p>

          <div className="rounded-xl border border-border-subtle bg-[#1b1b1b] p-4 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-all font-mono text-muted">
                NEXT_PUBLIC_SUPABASE_URL
              </span>
              <span className="shrink-0 font-semibold text-foreground">
                {supabaseEnv.url ? 'Set' : 'Not set'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-all font-mono text-muted">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </span>
              <span className="shrink-0 font-semibold text-foreground">
                {supabaseEnv.anonKey ? 'Set' : 'Not set'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-muted">Shop Slug</span>
              <span className="break-all font-mono text-accent">{shop.slug}</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-[#1b1b1b] p-3.5 text-xs text-muted">
            <Database
              className="mt-0.5 h-4 w-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            <p>
              Service-role keys remain strictly server-only in{' '}
              <code className="font-mono text-foreground">
                src/lib/supabase/admin.ts
              </code>{' '}
              and are never imported by browser code.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
