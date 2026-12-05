import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionOrderStatus,
  getMaxOrderableQuantity,
  isProductOrderable,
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

test('Product orderability and stock limits respect isAvailable and stockQuantity', () => {
  assert.equal(
    isProductOrderable({ isAvailable: false, stockQuantity: 10 }),
    false
  );
  assert.equal(
    getMaxOrderableQuantity({ isAvailable: false, stockQuantity: 10 }),
    0
  );
  assert.equal(
    isProductOrderable({ isAvailable: true, stockQuantity: null }),
    true
  );
  assert.equal(
    getMaxOrderableQuantity({ isAvailable: true, stockQuantity: null }),
    50
  );
  assert.equal(
    isProductOrderable({ isAvailable: true, stockQuantity: 0 }),
    false
  );
  assert.equal(
    getMaxOrderableQuantity({ isAvailable: true, stockQuantity: 3 }),
    3
  );
});

test('Order payload validator rejects malformed inputs and merges duplicate product IDs', () => {
  const missingDetails = validateCreateOrderPayload({
    shopId: VALID_SHOP_ID,
    customerName: 'A',
    roomNumber: '',
    items: [{ productId: VALID_PROD_ID, quantity: 1 }],
  });
  assert.equal(missingDetails.ok, false);

  const invalidQty = validateCreateOrderPayload({
    shopId: VALID_SHOP_ID,
    customerName: 'Aarav',
    roomNumber: 'C-214',
    items: [{ productId: VALID_PROD_ID, quantity: 0 }],
  });
  assert.equal(invalidQty.ok, false);

  const valid = validateCreateOrderPayload({
    shopId: VALID_SHOP_ID,
    customerName: '  Aarav Sharma  ',
    roomNumber: ' C-214 ',
    contactNumber: '+91 9876543210',
    price: 1, // should be ignored completely
    totalAmount: 1, // should be ignored completely
    items: [
      { productId: VALID_PROD_ID, quantity: 2 },
      { productId: VALID_PROD_ID, quantity: 3 },
    ],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.customerName, 'Aarav Sharma');
    assert.equal(valid.data.roomNumber, 'C-214');
    assert.deepEqual(valid.data.items, [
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
      room_number: 'C-214',
      contact_number: '+91 9999999999',
      notes: 'Internal note',
      idempotency_key: 'idem-1',
      total_amount: 40,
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
        quantity: 2,
        subtotal: 40,
      },
    ],
    { name: 'Hostel Block C', locationLabel: 'Room C-102' }
  );

  const record = publicView as unknown as Record<string, unknown>;
  assert.equal(record.orderNumber, 'RM-9999');
  assert.equal(record.shopName, 'Hostel Block C');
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
