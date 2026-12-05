'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import Image from 'next/image';
import { Check, Store, UploadCloud } from 'lucide-react';
import { useAdminShop } from '@/components/admin/AdminProvider';
import { ShopStatusControl } from '@/components/admin/ShopStatusControl';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

export default function AdminSettingsPage() {
  const {
    shop,
    isMutating,
    actionError,
    clearActionError,
    updateShopSettings,
    uploadShopLogo,
  } = useAdminShop();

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
      setLogoNotice('Logo ready. Click "Save Settings" to update your store.');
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Store Settings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage your shop profile, logo, pickup location, hours, and live
          customer announcement.
        </p>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-red-500/35 bg-red-500/12 px-4 py-3 text-xs text-red-200"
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

      {/* 8. Store Availability */}
      <ShopStatusControl />

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* 1. Shop Profile, 2. Shop Logo, 3. Shop Description */}
          <Card className="space-y-5 p-5 sm:p-6">
            <div className="border-b border-border-subtle pb-3">
              <h2 className="text-base font-semibold text-foreground">
                Shop Profile &amp; Branding
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                How your hostel convenience store appears to customers.
              </p>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium uppercase tracking-wider text-muted">
                Shop Logo
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border-subtle bg-surface">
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
                      className="h-6 w-6 text-muted opacity-55"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:border-accent/60 cursor-pointer">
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
                        disabled={isMutating}
                      />
                    </label>
                    {logoUrl ? (
                      <button
                        type="button"
                        onClick={() => {
                          setLogoUrl(null);
                          setLogoPath(null);
                        }}
                        className="text-xs text-red-300 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                  {logoNotice ? (
                    <p className="text-xs text-accent">{logoNotice}</p>
                  ) : (
                    <p className="text-xs text-muted">
                      JPEG, PNG, or WebP (max 2 MB)
                    </p>
                  )}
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
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isMutating}
                placeholder="Tell students what you stock and how pickup works..."
                className="w-full rounded-xl border border-border-subtle bg-surface p-3.5 text-sm text-foreground placeholder:text-muted/75 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>
          </Card>

          {/* 4. Pickup Address, 5. Contact Information, 6. Operating Hours, 7. Shop Announcement */}
          <Card className="space-y-5 p-5 sm:p-6">
            <div className="border-b border-border-subtle pb-3">
              <h2 className="text-base font-semibold text-foreground">
                Pickup, Contact &amp; Hours
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Shown on your storefront header, footer, and order tracking
                pages.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="shop-address"
                label="Pickup Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Block C, Room 102"
                disabled={isMutating}
              />
              <Input
                id="shop-phone"
                label="Contact Information"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="e.g. +91 98XXXXXXXX"
                disabled={isMutating}
              />
            </div>

            <Input
              id="opening-hours"
              label="Operating Hours"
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
                Shop Announcement
              </label>
              <textarea
                id="announcement-input"
                rows={2}
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                disabled={isMutating}
                placeholder="Share restock alerts or special pickup notes with students..."
                className="w-full rounded-xl border border-border-subtle bg-surface p-3.5 text-sm text-foreground placeholder:text-muted/75 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-accent"
                disabled={isMutating}
              />
              <span>List this shop publicly on the customer storefront</span>
            </label>
          </Card>
        </div>

        <div className="flex items-center justify-end gap-3">
          <Button type="submit" size="lg" disabled={isMutating}>
            {savedNotice ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                Settings Saved
              </>
            ) : isMutating ? (
              'Saving...'
            ) : (
              'Save Settings'
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
