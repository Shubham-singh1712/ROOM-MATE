import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoomDeliveryWhatsAppUrl,
  canTransitionOrderStatus,
  formatStockLabel,
  formatTelHref,
  getMaxOrderableQuantity,
  isProductOrderable,
  isRoomDeliveryEligible,
  ORDER_STATUS_MESSAGES,
  resolveDeliveryMethodForSubtotal,
  resolveNextPaymentStatus,
} from '../src/lib/orders/workflow.ts';
import { validateCreateOrderPayload } from '../src/lib/orders/validation.ts';
import {
  generateOrderNumber,
  generateTrackingToken,
  hashTrackingToken,
} from '../src/lib/utils/tracking.ts';
import { checkRateLimit } from '../src/lib/utils/rate-limit.ts';
import { mapPublicOrderTracking } from '../src/lib/data/mappers.ts';

const VALID_SHOP_ID = '11111111-1111-4111-8111-111111111111';
const VALID_PROD_ID = '22222222-2222-4222-8222-222222222222';

test('Order workflow enforces valid forward transitions and locks terminal states', () => {
  assert.equal(canTransitionOrderStatus('pending', 'accepted'), true);
  assert.equal(canTransitionOrderStatus('pending', 'rejected'), true);
  assert.equal(canTransitionOrderStatus('pending', 'completed'), false);
  assert.equal(canTransitionOrderStatus('accepted', 'preparing'), true);
  assert.equal(canTransitionOrderStatus('accepted', 'ready'), true);
  assert.equal(canTransitionOrderStatus('accepted', 'rejected'), false);
  assert.equal(canTransitionOrderStatus('preparing', 'ready'), true);
  assert.equal(canTransitionOrderStatus('ready', 'completed'), true);
  assert.equal(canTransitionOrderStatus('completed', 'pending'), false);
  assert.equal(canTransitionOrderStatus('rejected', 'accepted'), false);
  assert.equal(canTransitionOrderStatus('cancelled', 'ready'), false);
});

test('Payment status resolves to paid on completion and cancelled on rejection', () => {
  assert.equal(resolveNextPaymentStatus('completed', 'pending'), 'paid');
  assert.equal(resolveNextPaymentStatus('rejected', 'pending'), 'cancelled');
  assert.equal(resolveNextPaymentStatus('cancelled', 'pending'), 'cancelled');
  assert.equal(resolveNextPaymentStatus('accepted', 'pending'), 'pending');
});

test('Product orderability and stock labels handle quantities 1, 5, 0, and untracked', () => {
  assert.equal(
    formatStockLabel({ isAvailable: true, stockQuantity: 1 }),
    '1 available'
  );
  assert.equal(
    isProductOrderable({ isAvailable: true, stockQuantity: 1 }),
    true
  );

  assert.equal(
    formatStockLabel({ isAvailable: true, stockQuantity: 5 }),
    '5 available'
  );
  assert.equal(
    getMaxOrderableQuantity({ isAvailable: true, stockQuantity: 5 }),
    5
  );

  assert.equal(
    formatStockLabel({ isAvailable: true, stockQuantity: 0 }),
    'Sold Out'
  );
  assert.equal(
    isProductOrderable({ isAvailable: true, stockQuantity: 0 }),
    false
  );
  assert.equal(
    getMaxOrderableQuantity({ isAvailable: true, stockQuantity: 0 }),
    0
  );

  assert.equal(
    formatStockLabel({ isAvailable: false, stockQuantity: 10 }),
    'Sold Out'
  );
  assert.equal(
    formatStockLabel({ isAvailable: true, stockQuantity: null }),
    'Available'
  );
});

test('Room delivery threshold strictly requires subtotal > ₹80 and auto-switches when falling below threshold', () => {
  assert.equal(isRoomDeliveryEligible(40), false);
  assert.equal(isRoomDeliveryEligible(80), false);
  assert.equal(isRoomDeliveryEligible(81), true);
  assert.equal(isRoomDeliveryEligible(120), true);

  // Cart drops from ₹100 (with room_delivery selected) to ₹70 -> must auto-switch to self_pickup
  const above = resolveDeliveryMethodForSubtotal('room_delivery', 100);
  assert.equal(above.deliveryMethod, 'room_delivery');
  assert.equal(above.autoSwitched, false);

  const dropped = resolveDeliveryMethodForSubtotal('room_delivery', 70);
  assert.equal(dropped.deliveryMethod, 'self_pickup');
  assert.equal(dropped.autoSwitched, true);

  const atBoundary = resolveDeliveryMethodForSubtotal('room_delivery', 80);
  assert.equal(atBoundary.deliveryMethod, 'self_pickup');
  assert.equal(atBoundary.autoSwitched, true);
});

test('Order status messages and manual Room Delivery WhatsApp/tel builders work cleanly', () => {
  assert.equal(
    ORDER_STATUS_MESSAGES.pending,
    'Your order has been sent to the seller.'
  );
  assert.equal(
    ORDER_STATUS_MESSAGES.accepted,
    'Your order has been accepted.'
  );
  assert.equal(
    ORDER_STATUS_MESSAGES.preparing,
    'Your order is being prepared.'
  );
  assert.equal(
    ORDER_STATUS_MESSAGES.ready,
    "Your order is ready. Visit the seller's room to collect it."
  );
  assert.equal(
    ORDER_STATUS_MESSAGES.completed,
    'Order completed. Thank you for shopping with ROOMMART!'
  );
  assert.equal(
    ORDER_STATUS_MESSAGES.rejected,
    'Sorry, the seller cannot fulfil this order.'
  );

  assert.equal(formatTelHref('7488829969'), 'tel:7488829969');
  assert.equal(formatTelHref(null), null);

  const waUrl = buildRoomDeliveryWhatsAppUrl('7488829969', {
    shopName: 'BLOCK I',
    customerName: 'Aarav',
    roomNumber: 'C-214',
    items: [{ name: 'Maggi', quantity: 5, unitPriceInr: 20 }],
    totalInr: 100,
  });
  assert.ok(waUrl && waUrl.startsWith('https://wa.me/917488829969?text='));
  const decoded = decodeURIComponent(waUrl.split('?text=')[1]);
  assert.ok(decoded.includes('BLOCK I'));
  assert.ok(decoded.includes('Maggi x 5'));
  assert.ok(decoded.includes('Rs.100'));
  assert.equal(
    buildRoomDeliveryWhatsAppUrl(null, {
      shopName: 'BLOCK I',
      items: [],
      totalInr: 100,
    }),
    null
  );
});

test('Order payload validator requires roomNumber for self_pickup and blocks online room_delivery', () => {
  // Self pickup MUST require roomNumber and customerName
  const missingRoomOnSelfPickup = validateCreateOrderPayload({
    shopId: VALID_SHOP_ID,
    customerName: 'Aarav Sharma',
    deliveryMethod: 'self_pickup',
    roomNumber: '',
    items: [{ productId: VALID_PROD_ID, quantity: 1 }],
  });
  assert.equal(missingRoomOnSelfPickup.ok, false);

  // Room delivery cannot be placed as an automatic online order
  const blockedOnlineRoomDelivery = validateCreateOrderPayload({
    shopId: VALID_SHOP_ID,
    customerName: 'Aarav Sharma',
    deliveryMethod: 'room_delivery',
    roomNumber: 'C-214',
    items: [{ productId: VALID_PROD_ID, quantity: 6 }],
  });
  assert.equal(blockedOnlineRoomDelivery.ok, false);

  const invalidDeliveryMethod = validateCreateOrderPayload({
    shopId: VALID_SHOP_ID,
    customerName: 'Aarav Sharma',
    deliveryMethod: 'drone',
    roomNumber: 'C-214',
    items: [{ productId: VALID_PROD_ID, quantity: 1 }],
  });
  assert.equal(invalidDeliveryMethod.ok, false);

  const invalidQty = validateCreateOrderPayload({
    shopId: VALID_SHOP_ID,
    customerName: 'Aarav',
    deliveryMethod: 'self_pickup',
    roomNumber: 'C-214',
    items: [{ productId: VALID_PROD_ID, quantity: 0 }],
  });
  assert.equal(invalidQty.ok, false);

  const validSelfPickup = validateCreateOrderPayload({
    shopId: VALID_SHOP_ID,
    customerName: '  Aarav Sharma  ',
    deliveryMethod: 'self_pickup',
    roomNumber: ' C-214 ',
    contactNumber: '+91 9876543210',
    price: 1, // ignored server-side
    totalAmount: 1, // ignored server-side
    items: [
      { productId: VALID_PROD_ID, quantity: 2 },
      { productId: VALID_PROD_ID, quantity: 3 },
    ],
  });
  assert.equal(validSelfPickup.ok, true);
  if (validSelfPickup.ok) {
    assert.equal(validSelfPickup.data.customerName, 'Aarav Sharma');
    assert.equal(validSelfPickup.data.deliveryMethod, 'self_pickup');
    assert.equal(validSelfPickup.data.hostelBlock, null);
    assert.equal(validSelfPickup.data.roomNumber, 'C-214');
    assert.deepEqual(validSelfPickup.data.items, [
      { productId: VALID_PROD_ID, quantity: 5 },
    ]);
  }
});

test('Tracking tokens are high-entropy and SHA-256 hashed cleanly', () => {
  const token1 = generateTrackingToken();
  const token2 = generateTrackingToken();
  assert.notEqual(token1, token2);
  assert.ok(token1.length >= 32);

  const hash1 = hashTrackingToken(token1);
  assert.match(hash1, /^[0-9a-f]{64}$/);
  assert.equal(hash1, hashTrackingToken(`  ${token1}  `));

  const orderNum = generateOrderNumber();
  assert.match(orderNum, /^RM-[A-Z0-9]+$/);
});

test('Public tracking mapper omits private fields (contactNumber, tokenHash, notes)', () => {
  const publicView = mapPublicOrderTracking(
    {
      id: 'ord-1',
      shop_id: VALID_SHOP_ID,
      order_number: 'RM-9999',
      tracking_token_hash: 'secret-sha256-hash',
      customer_name: 'Private Name',
      delivery_method: 'room_delivery',
      hostel_block: 'Block C',
      room_number: 'C-214',
      contact_number: '+91 9999999999',
      notes: 'Internal note',
      idempotency_key: 'idem-1',
      total_amount: 120,
      payment_method: 'cash_on_pickup',
      payment_status: 'pending',
      status: 'ready',
      created_at: '2026-12-05T12:00:00Z',
      updated_at: '2026-12-05T12:05:00Z',
    },
    [
      {
        id: 'oi-1',
        order_id: 'ord-1',
        product_id: VALID_PROD_ID,
        product_name: 'Maggi',
        unit_price: 20,
        quantity: 6,
        subtotal: 120,
      },
    ],
    { name: 'Hostel Block C', locationLabel: 'Room C-102' }
  );

  const record = publicView as unknown as Record<string, unknown>;
  assert.equal(record.orderNumber, 'RM-9999');
  assert.equal(record.shopName, 'Hostel Block C');
  assert.equal(record.deliveryMethod, 'room_delivery');
  assert.equal(record.hostelBlock, 'Block C');
  assert.equal(record.roomNumber, 'C-214');
  assert.equal(record.contact_number, undefined);
  assert.equal(record.contactNumber, undefined);
  assert.equal(record.tracking_token_hash, undefined);
  assert.equal(record.notes, undefined);
});

test('Rate limiter blocks excessive requests within window', () => {
  const key = `test-rate-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  const blocked = checkRateLimit(key, 2, 10_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
});
