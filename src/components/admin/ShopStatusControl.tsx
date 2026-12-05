'use client';

import { Power } from 'lucide-react';
import { useAdminShop } from '@/components/admin/AdminProvider';
import { ShopStatusBadge } from '@/components/shared/ShopStatusBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export function ShopStatusControl() {
  const { shop, isMutating, toggleShopOpen } = useAdminShop();

  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-base font-semibold text-foreground">
            Store Availability Control
          </h2>
          <ShopStatusBadge isOpen={shop.isOpen} />
        </div>
        <p className="text-sm text-muted">
          {shop.isOpen
            ? `Students in ${shop.hostelName} can currently browse and place orders.`
            : 'Storefront ordering is paused. Students see a closed badge on the homepage.'}
        </p>
      </div>

      <Button
        variant={shop.isOpen ? 'danger' : 'primary'}
        size="lg"
        disabled={isMutating}
        onClick={() => void toggleShopOpen()}
        className="shrink-0"
      >
        <Power className="h-4 w-4" aria-hidden="true" />
        <span>{shop.isOpen ? 'Close Shop' : 'Open Shop'}</span>
      </Button>
    </Card>
  );
}
