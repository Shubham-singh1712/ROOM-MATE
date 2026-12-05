import Link from 'next/link';
import { MoonStar } from 'lucide-react';
import { SITE_CONFIG } from '@/config/site';
import { cn } from '@/lib/utils/cn';

interface BrandLogoProps {
  href?: string;
  subtitle?: string;
  className?: string;
}

export function BrandLogo({
  href = '/',
  subtitle,
  className,
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 rounded-xl',
        className
      )}
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-[#151515] transition-transform duration-150 group-hover:scale-105">
        <MoonStar className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-base font-bold tracking-[0.08em] text-foreground">
          {SITE_CONFIG.brandName}
        </span>
        <span className="mt-1 text-[11px] font-medium text-muted">
          {subtitle ?? SITE_CONFIG.tagline}
        </span>
      </span>
    </Link>
  );
}
