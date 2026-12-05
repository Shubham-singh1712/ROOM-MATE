import type { DeliveryMethod } from '@/types';

export interface CreateOrderInputItem {
  productId: string;
  quantity: number;
}

export interface ValidatedOrderInput {
  shopId: string;
  customerName: string;
  deliveryMethod: DeliveryMethod;
  hostelBlock: string | null;
  roomNumber: string | null;
  contactNumber: string | null;
  idempotencyKey: string | null;
  items: CreateOrderInputItem[];
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const CONTACT_REGEX = /^[+\d\s\-()]{7,20}$/;

export function validateCreateOrderPayload(rawBody: unknown):
  | { ok: true; data: ValidatedOrderInput }
  | { ok: false; error: string } {
  if (!rawBody || typeof rawBody !== 'object') {
    return { ok: false, error: 'Invalid request payload.' };
  }

  const body = rawBody as Record<string, unknown>;
  const shopId = typeof body.shopId === 'string' ? body.shopId.trim() : '';
  const customerName =
    typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const rawDelivery =
    body.deliveryMethod === undefined || body.deliveryMethod === null
      ? 'self_pickup'
      : typeof body.deliveryMethod === 'string'
        ? body.deliveryMethod.trim()
        : '__invalid__';

  if (rawDelivery !== 'self_pickup' && rawDelivery !== 'room_delivery') {
    return { ok: false, error: 'Invalid delivery method.' };
  }
  const deliveryMethod: DeliveryMethod = rawDelivery;

  const rawHostelBlock =
    typeof body.hostelBlock === 'string' ? body.hostelBlock.trim() : '';
  const rawRoomNumber =
    typeof body.roomNumber === 'string' ? body.roomNumber.trim() : '';
  const rawContact =
    typeof body.contactNumber === 'string' ? body.contactNumber.trim() : '';
  const idempotencyKey =
    typeof body.idempotencyKey === 'string'
      ? body.idempotencyKey.trim().slice(0, 128)
      : '';

  if (!UUID_REGEX.test(shopId)) {
    return { ok: false, error: 'Valid shop ID is required.' };
  }

  if (customerName.length < 2 || customerName.length > 80) {
    return {
      ok: false,
      error: 'Customer name must be between 2 and 80 characters.',
    };
  }

  if (deliveryMethod === 'room_delivery') {
    if (rawHostelBlock.length < 1 || rawHostelBlock.length > 60) {
      return {
        ok: false,
        error:
          'Hostel / block is required for room delivery (max 60 characters).',
      };
    }

    if (rawRoomNumber.length < 1 || rawRoomNumber.length > 40) {
      return {
        ok: false,
        error: 'Hostel room number is required for room delivery (max 40 characters).',
      };
    }
  }

  if (rawContact && !CONTACT_REGEX.test(rawContact)) {
    return {
      ok: false,
      error: 'Contact number must be 7–20 digits or phone characters.',
    };
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { ok: false, error: 'Your cart cannot be empty.' };
  }

  if (body.items.length > 30) {
    return { ok: false, error: 'Too many distinct items in a single order.' };
  }

  const mergedQuantities = new Map<string, number>();
  for (const entry of body.items) {
    if (!entry || typeof entry !== 'object') {
      return { ok: false, error: 'Malformed cart item.' };
    }
    const item = entry as Record<string, unknown>;
    const productId =
      typeof item.productId === 'string' ? item.productId.trim() : '';
    const quantity = Number(item.quantity);

    if (!UUID_REGEX.test(productId)) {
      return { ok: false, error: 'Invalid product identifier in cart.' };
    }

    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
      return {
        ok: false,
        error: 'Each product quantity must be an integer between 1 and 50.',
      };
    }

    const nextTotal = (mergedQuantities.get(productId) ?? 0) + quantity;
    if (nextTotal > 50) {
      return {
        ok: false,
        error: 'Maximum 50 units per product in a single order.',
      };
    }
    mergedQuantities.set(productId, nextTotal);
  }

  return {
    ok: true,
    data: {
      shopId,
      customerName,
      deliveryMethod,
      hostelBlock: deliveryMethod === 'room_delivery' ? rawHostelBlock : null,
      roomNumber: deliveryMethod === 'room_delivery' ? rawRoomNumber : null,
      contactNumber: rawContact || null,
      idempotencyKey: idempotencyKey || null,
      items: Array.from(mergedQuantities.entries()).map(
        ([productId, quantity]) => ({ productId, quantity })
      ),
    },
  };
}
