'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Store, UploadCloud } from 'lucide-react';
import { AdminLogoutButton } from '@/components/admin/AdminLogoutButton';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

interface SellerShopOnboardingProps {
  userEmail: string | null;
  initialError?: string | null;
}

export function SellerShopOnboarding({
  userEmail,
  initialError = null,
}: SellerShopOnboardingProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [address, setAddress] = useState('');
  const [openingHours, setOpeningHours] = useState('9:00 PM – 3:00 AM');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);

  const handleLogoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMessage('Shop logo must be a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage('Shop logo must be 2 MB or smaller.');
      return;
    }

    setIsUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/admin/shop/logo', {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json()) as {
        logoUrl?: string;
        logoPath?: string;
        error?: string;
      };
      if (!res.ok || !json.logoUrl || !json.logoPath) {
        setErrorMessage(json.error ?? 'Failed to upload shop logo.');
        return;
      }
      setLogoUrl(json.logoUrl);
      setLogoPath(json.logoPath);
    } catch {
      setErrorMessage('Network error while uploading shop logo.');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleCreateShop = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setErrorMessage('Please enter a shop name (at least 2 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/shop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          description: description.trim() || null,
          contactPhone: contactPhone.trim() || null,
          address: address.trim() || null,
          openingHours: openingHours.trim() || '9:00 PM – 3:00 AM',
          logoUrl,
          logoPath,
        }),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error ?? 'Unable to create shop.');
        return;
      }

      router.refresh();
    } catch {
      setErrorMessage('Network error while creating your shop.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BrandLogo href="/" subtitle="Seller Onboarding" />
          <AdminLogoutButton />
        </div>

        <Card className="space-y-6 p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#151515]">
              <Store className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Create Your Hostel Store
              </h1>
              <p className="text-sm text-muted">
                Signed in as{' '}
                <span className="font-medium text-foreground">
                  {userEmail ?? 'seller'}
                </span>
                . Set up your shop profile once — you will go straight to your
                dashboard on future logins.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateShop} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Input
                id="onboarding-shop-name"
                label="Shop Name *"
                placeholder="e.g. Block C Midnight Store"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="onboarding-description"
                className="block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Shop Description
              </label>
              <textarea
                id="onboarding-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isSubmitting}
                placeholder="Tell students what you stock and your pickup wing..."
                className="w-full rounded-xl border border-border-subtle bg-[#1b1b1b] p-3.5 text-sm text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none"
              />
            </div>

            <Input
              id="onboarding-address"
              label="Hostel Room / Address"
              placeholder="e.g. Block C, Room 102"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              disabled={isSubmitting}
            />

            <Input
              id="onboarding-phone"
              label="Contact Phone"
              placeholder="e.g. +91 98XXXXXXXX"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              disabled={isSubmitting}
            />

            <div className="sm:col-span-2">
              <Input
                id="onboarding-hours"
                label="Operating Hours"
                placeholder="e.g. 9:00 PM – 3:00 AM"
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <div className="sm:col-span-2 space-y-2">
              <span className="block text-xs font-medium uppercase tracking-wider text-muted">
                Shop Logo (Optional • JPEG / PNG / WebP, max 2 MB)
              </span>
              <div className="flex flex-wrap items-center gap-4">
                {logoUrl ? (
                  <div className="relative h-14 w-14 overflow-hidden rounded-xl border border-border-subtle bg-[#1b1b1b]">
                    <Image
                      src={logoUrl}
                      alt="Shop logo preview"
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </div>
                ) : null}

                <label className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-[#1b1b1b] px-4 py-2.5 text-xs font-medium text-foreground hover:border-accent/60 cursor-pointer">
                  <UploadCloud className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>
                    {isUploadingLogo
                      ? 'Uploading...'
                      : logoUrl
                        ? 'Change Logo'
                        : 'Upload Logo'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleLogoUpload(e)}
                    className="sr-only"
                    disabled={isUploadingLogo || isSubmitting}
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
            </div>

            {errorMessage ? (
              <div
                role="alert"
                className="sm:col-span-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
              >
                {errorMessage}
              </div>
            ) : null}

            <div className="sm:col-span-2 flex items-center justify-between border-t border-border-subtle pt-4">
              <Link
                href="/"
                className="text-xs font-medium text-muted hover:text-foreground"
              >
                ← View Storefront
              </Link>
              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting || isUploadingLogo}
              >
                {isSubmitting ? 'Creating Shop...' : 'Create Shop & Continue'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
