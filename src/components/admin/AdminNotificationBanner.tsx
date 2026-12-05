'use client';

import Link from 'next/link';
import { BellRing, Volume2, VolumeX, X } from 'lucide-react';
import { useAdminShop } from '@/components/admin/AdminProvider';
import { Button } from '@/components/ui/Button';
import { formatInr } from '@/lib/utils/format';

export function AdminNotificationBanner() {
  const {
    newOrderAlert,
    dismissNewOrderAlert,
    isMuted,
    toggleMute,
  } = useAdminShop();

  if (!newOrderAlert) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-6 flex flex-col gap-3 rounded-2xl border border-accent/50 bg-accent/12 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-[#202020]">
          <BellRing className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-bold text-foreground">
            New Incoming Order {newOrderAlert.orderNumber} •{' '}
            <span className="font-mono text-accent">
              {formatInr(newOrderAlert.totalAmountInr)}
            </span>
          </p>
          <p className="text-xs text-muted">
            {newOrderAlert.customerName} (
            {newOrderAlert.deliveryMethod === 'room_delivery'
              ? `Room Delivery • ${newOrderAlert.hostelBlock ? `${newOrderAlert.hostelBlock} ` : ''}Room ${newOrderAlert.roomNumber}`
              : 'Self Pickup'}
            ) • {newOrderAlert.items.length} item(s)
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleMute}
          aria-label={isMuted ? 'Unmute order alerts' : 'Mute order alerts'}
        >
          {isMuted ? (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 text-accent" aria-hidden="true" />
          )}
          <span>{isMuted ? 'Muted' : 'Sound On'}</span>
        </Button>

        <Link
          href="/admin/orders?tab=pending"
          onClick={dismissNewOrderAlert}
        >
          <Button size="sm">View Order</Button>
        </Link>

        <button
          type="button"
          onClick={dismissNewOrderAlert}
          aria-label="Dismiss notification"
          className="rounded-lg p-1.5 text-muted hover:text-foreground cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
