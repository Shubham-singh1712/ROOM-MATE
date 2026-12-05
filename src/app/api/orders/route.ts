import { NextResponse } from 'next/server';
import { validateCreateOrderPayload } from '@/lib/orders/validation';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import {
  generateOrderNumber,
  generateTrackingToken,
  hashTrackingToken,
} from '@/lib/utils/tracking';

function mapRpcErrorToResponse(message: string) {
  if (message.includes('DUPLICATE_ORDER:')) {
    return NextResponse.json(
      { error: message.replace(/^.*DUPLICATE_ORDER:\s*/, '') },
      { status: 409 }
    );
  }
  if (message.includes('SHOP_CLOSED:')) {
    return NextResponse.json(
      { error: message.replace(/^.*SHOP_CLOSED:\s*/, '') },
      { status: 409 }
    );
  }
  if (
    message.includes('PRODUCT_UNAVAILABLE:') ||
    message.includes('OUT_OF_STOCK:') ||
    message.includes('INSUFFICIENT_STOCK:')
  ) {
    return NextResponse.json(
      { error: message.replace(/^.*?(PRODUCT_UNAVAILABLE|OUT_OF_STOCK|INSUFFICIENT_STOCK):\s*/, '') },
      { status: 409 }
    );
  }
  if (
    message.includes('SHOP_NOT_FOUND:') ||
    message.includes('PRODUCT_NOT_FOUND:')
  ) {
    return NextResponse.json(
      { error: message.replace(/^.*?(SHOP_NOT_FOUND|PRODUCT_NOT_FOUND):\s*/, '') },
      { status: 404 }
    );
  }
  if (
    message.includes('VALIDATION_ERROR:') ||
    message.includes('DELIVERY_INELIGIBLE:')
  ) {
    return NextResponse.json(
      {
        error: message.replace(
          /^.*?(VALIDATION_ERROR|DELIVERY_INELIGIBLE):\s*/,
          ''
        ),
      },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { error: 'Unable to place order right now. Please try again.' },
    { status: 500 }
  );
}

/**
 * Secure guest checkout endpoint.
 * Delegates order creation, pricing, shop-open verification, and atomic
 * tracked-stock decrement to PostgreSQL `create_order_atomic`.
 */
export async function POST(request: Request) {
  const { isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    return NextResponse.json(
      {
        error:
          'Supabase is not configured. Add credentials to .env.local to place live orders.',
      },
      { status: 503 }
    );
  }

  const forwardedFor = request.headers.get('x-forwarded-for') ?? 'local';
  const clientIp = forwardedFor.split(',')[0]?.trim() || 'local';
  const rateCheck = checkRateLimit(`create-order:${clientIp}`, 15, 60_000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: 'Too many order attempts. Please wait a moment and try again.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rateCheck.retryAfterSeconds) },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const validation = validateCreateOrderPayload(rawBody);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const adminClient = createSupabaseAdminClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          'Order service requires SUPABASE_SERVICE_ROLE_KEY to be configured on the server.',
      },
      { status: 503 }
    );
  }

  const rawTrackingToken = generateTrackingToken();
  const trackingTokenHash = hashTrackingToken(rawTrackingToken);
  const orderNumber = generateOrderNumber();

  const { data, error } = await adminClient.rpc('create_order_atomic', {
    p_shop_id: validation.data.shopId,
    p_order_number: orderNumber,
    p_tracking_token_hash: trackingTokenHash,
    p_customer_name: validation.data.customerName,
    p_delivery_method: validation.data.deliveryMethod,
    p_hostel_block: validation.data.hostelBlock,
    p_room_number: validation.data.roomNumber,
    p_contact_number: validation.data.contactNumber,
    p_idempotency_key: validation.data.idempotencyKey,
    p_items: validation.data.items.map((entry) => ({
      product_id: entry.productId,
      quantity: entry.quantity,
    })),
  });

  if (error) {
    return mapRpcErrorToResponse(error.message);
  }

  const created = Array.isArray(data) ? data[0] : null;
  if (!created) {
    return NextResponse.json(
      { error: 'Order creation returned no confirmation.' },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      orderNumber: created.order_number,
      totalAmountInr: Number(created.total_amount),
      trackingToken: rawTrackingToken,
    },
    { status: 201 }
  );
}
