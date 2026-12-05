import type { Metadata, Viewport } from 'next';
import { SITE_CONFIG } from '@/config/site';
import { CartProvider } from '@/hooks/useCart';
import { DemoShopProvider } from '@/hooks/useShopDemoState';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: `${SITE_CONFIG.brandName} — ${SITE_CONFIG.tagline}`,
    template: `%s | ${SITE_CONFIG.brandName}`,
  },
  description: SITE_CONFIG.description,
};

export const viewport: Viewport = {
  themeColor: '#202020',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-background text-foreground flex flex-col">
        <DemoShopProvider>
          <CartProvider>{children}</CartProvider>
        </DemoShopProvider>
      </body>
    </html>
  );
}
