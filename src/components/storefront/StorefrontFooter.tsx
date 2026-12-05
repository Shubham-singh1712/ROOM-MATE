import Link from 'next/link';
import { SITE_CONFIG } from '@/config/site';

export function StorefrontFooter() {
  return (
    <footer className="mt-auto border-t border-border-subtle bg-[#151515] pb-20 md:pb-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-semibold tracking-wider text-foreground">
            {SITE_CONFIG.brandName} — {SITE_CONFIG.tagline}
          </p>
          <p>
            Hostel convenience ordering platform • Multi-shop ready architecture
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Link href="/cart" className="hover:text-foreground transition-colors">
            Cart
          </Link>
          <Link
            href="/track/rm-night-104"
            className="hover:text-foreground transition-colors"
          >
            Track Order
          </Link>
          <Link
            href="/admin"
            prefetch={false}
            className="hover:text-accent transition-colors"
          >
            Seller Dashboard
          </Link>
        </div>
      </div>
    </footer>
  );
}
