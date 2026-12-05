export interface NavItem {
  label: string;
  href: string;
  iconName:
    | 'store'
    | 'shopping-bag'
    | 'radar'
    | 'layout-dashboard'
    | 'package'
    | 'clipboard-list'
    | 'settings';
}

export const CUSTOMER_NAV_ITEMS: NavItem[] = [
  { label: 'Store', href: '/', iconName: 'store' },
  { label: 'Cart', href: '/cart', iconName: 'shopping-bag' },
  { label: 'Track', href: '/track/rm-night-104', iconName: 'radar' },
  { label: 'Seller', href: '/admin', iconName: 'layout-dashboard' },
];

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: 'Overview', href: '/admin', iconName: 'layout-dashboard' },
  { label: 'Products', href: '/admin/products', iconName: 'package' },
  { label: 'Orders', href: '/admin/orders', iconName: 'clipboard-list' },
  { label: 'Settings', href: '/admin/settings', iconName: 'settings' },
];
