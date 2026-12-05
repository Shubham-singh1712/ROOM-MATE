import type { DeliveryMethod, OrderStatus, PaymentStatus } from '@/types';

export const PICKUP_INSTRUCTIONS =
  "Your order will be collected directly from the seller's room. Wait for the seller to accept your order and mark it ready before visiting." as const;

export const ROOM_DELIVERY_MIN_SUBTOTAL_INR = 80;

export const ORDER_STATUS_MESSAGES: Record<OrderStatus, string> = {
  pending: 'Your order has been sent to the seller.',
  accepted: 'Your order has been accepted.',
  preparing: 'Your order is being prepared.',
  ready: "Your order is ready. Visit the seller's room to collect it.",
  completed: 'Order completed. Thank you for shopping with ROOMMART!',
  rejected: 'Sorry, the seller cannot fulfil this order.',
  cancelled: 'This order has been cancelled.',
};

export function isRoomDeliveryEligible(subtotalInr: number): boolean {
  return (
    Number.isFinite(subtotalInr) && subtotalInr > ROOM_DELIVERY_MIN_SUBTOTAL_INR
  );
}

export function resolveDeliveryMethodForSubtotal(
  currentMethod: DeliveryMethod,
  subtotalInr: number
): { deliveryMethod: DeliveryMethod; autoSwitched: boolean } {
  if (currentMethod === 'room_delivery' && !isRoomDeliveryEligible(subtotalInr)) {
    return { deliveryMethod: 'self_pickup', autoSwitched: true };
  }
  return { deliveryMethod: currentMethod, autoSwitched: false };
}

export function formatStockLabel(product: {
  isAvailable: boolean;
  stockQuantity?: number | null;
}): string {
  if (!isProductOrderable(product)) {
    return 'Sold Out';
  }
  if (product.stockQuantity !== null && product.stockQuantity !== undefined) {
    return `${product.stockQuantity} available`;
  }
  return 'Available';
}

export function formatTelHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.trim().replace(/[^\d+]/g, '');
  if (cleaned.replace(/\D/g, '').length < 7) return null;
  return `tel:${cleaned}`;
}

export function normalizeWhatsAppDigits(
  phone: string | null | undefined
): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function buildRoomDeliveryWhatsAppUrl(
  phone: string | null | undefined,
  details: {
    shopName: string;
    customerName?: string;
    roomNumber?: string;
    items: Array<{ name: string; quantity: number; unitPriceInr: number }>;
    totalInr: number;
  }
): string | null {
  const waDigits = normalizeWhatsAppDigits(phone);
  if (!waDigits) return null;

  const itemLines = details.items
    .map(
      (item) =>
        `- ${item.name} x ${item.quantity} = Rs.${Math.round(item.unitPriceInr * item.quantity)}`
    )
    .join('\n');

  const lines = [
    `Hi ${details.shopName}, I would like to arrange Room Delivery via ROOMMART:`,
    ...(details.customerName?.trim()
      ? [`Name: ${details.customerName.trim()}`]
      : []),
    ...(details.roomNumber?.trim()
      ? [`Room: ${details.roomNumber.trim()}`]
      : []),
    'Items:',
    itemLines,
    `Total: Rs.${Math.round(details.totalInr)}`,
    'Please let me know payment details and delivery confirmation.',
  ];

  return `https://wa.me/${waDigits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing', 'ready', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['completed', 'cancelled'],
  completed: [],
  rejected: [],
  cancelled: [],
};

export const TERMINAL_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'completed',
  'rejected',
  'cancelled',
]);

export function canTransitionOrderStatus(
  fromStatus: OrderStatus,
  toStatus: OrderStatus
): boolean {
  if (fromStatus === toStatus) return true;
  return ORDER_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

export function resolveNextPaymentStatus(
  nextStatus: OrderStatus,
  currentPaymentStatus: PaymentStatus,
  explicitPaymentStatus?: PaymentStatus
): PaymentStatus {
  if (explicitPaymentStatus) {
    return explicitPaymentStatus;
  }
  if (nextStatus === 'completed') {
    return 'paid';
  }
  if (nextStatus === 'rejected' || nextStatus === 'cancelled') {
    return 'cancelled';
  }
  return currentPaymentStatus;
}

export function isProductOrderable(product: {
  isAvailable: boolean;
  stockQuantity?: number | null;
}): boolean {
  if (!product.isAvailable) return false;
  if (product.stockQuantity !== null && product.stockQuantity !== undefined) {
    return product.stockQuantity > 0;
  }
  return true;
}

export function getMaxOrderableQuantity(product: {
  isAvailable: boolean;
  stockQuantity?: number | null;
}): number {
  if (!product.isAvailable) return 0;
  if (product.stockQuantity !== null && product.stockQuantity !== undefined) {
    return Math.max(0, Math.min(50, product.stockQuantity));
  }
  return 50;
}
