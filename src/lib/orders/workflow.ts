import type { OrderStatus, PaymentStatus } from '@/types';

export const PICKUP_INSTRUCTIONS =
  "Your order will be collected directly from the seller's room. Wait for the seller to accept your order and mark it ready before visiting." as const;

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
