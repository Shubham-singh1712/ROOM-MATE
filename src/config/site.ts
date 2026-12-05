import type { OrderStatus, ProductCategory } from '@/types';

export interface CategoryConfig {
  id: ProductCategory | 'all';
  label: string;
}

export const SITE_CONFIG = {
  brandName: 'ROOMMART',
  tagline: 'Midnight made convenient.',
  description:
    'Hostel-based late-night convenience store for instant snacks, noodles, drinks, and essentials.',
  currencySymbol: '₹',
  defaultShopSlug:
    process.env.NEXT_PUBLIC_DEFAULT_SHOP_SLUG ?? 'roommart-main',
} as const;

export const PRODUCT_CATEGORIES: CategoryConfig[] = [
  { id: 'all', label: 'All Items' },
  { id: 'noodles', label: 'Noodles' },
  { id: 'snacks', label: 'Snacks' },
  { id: 'drinks', label: 'Drinks' },
  { id: 'chocolates', label: 'Chocolates' },
  { id: 'biscuits', label: 'Biscuits' },
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; tone: 'warning' | 'accent' | 'success' | 'danger' | 'neutral' }
> = {
  pending: { label: 'Pending', tone: 'warning' },
  accepted: { label: 'Accepted', tone: 'accent' },
  preparing: { label: 'Preparing', tone: 'accent' },
  ready: { label: 'Ready for Pickup', tone: 'success' },
  completed: { label: 'Completed', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};
