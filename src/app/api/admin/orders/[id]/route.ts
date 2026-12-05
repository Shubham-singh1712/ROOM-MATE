import { NextResponse, type NextRequest } from 'next/server';
import { mapOrderRow } from '@/lib/data/mappers';
import { getAuthenticatedSellerShop } from '@/lib/data/shops';
import { canTransitionOrderStatus } from '@/lib/orders/workflow';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { OrderStatus, PaymentStatus } from '@/types';

const VALID_STATUSES = new Set<OrderStatus>([
  'pending',
  'accepted',
  'preparing',
  'ready',
  'completed',
  'rejected',
  'cancelled',
]);

const VALID_PAYMENT_STATUSES = new Set<PaymentStatus>([
  'pending',
  'paid',
  'cancelled',
]);

interface UpdateOrderBody {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext<'/api/admin/orders/[id]'>
) {
  const { id } = await context.params;
  const { user, shop, source, error } = await getAuthenticatedSellerShop();

  if (source === 'sample') {
    return NextResponse.json(
      { error: 'Supabase is not configured yet.' },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  if (!shop) {
    return NextResponse.json(
      { error: error ?? 'No seller shop found.' },
      { status: 403 }
    );
  }

  let body: UpdateOrderBody;
  try {
    body = (await request.json()) as UpdateOrderBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (body.status !== undefined && !VALID_STATUSES.has(body.status)) {
    return NextResponse.json({ error: 'Invalid order status.' }, { status: 400 });
  }

  if (
    body.paymentStatus !== undefined &&
    !VALID_PAYMENT_STATUSES.has(body.paymentStatus)
  ) {
    return NextResponse.json(
      { error: 'Invalid payment status.' },
      { status: 400 }
    );
  }

  if (body.status === undefined && body.paymentStatus === undefined) {
    return NextResponse.json(
      { error: 'No valid fields provided for update.' },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase client unavailable.' },
      { status: 500 }
    );
  }

  const { data: existing, error: fetchError } = await supabase
    .from('orders')
    .select('id, status')
    .eq('id', id)
    .eq('shop_id', shop.id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  const nextStatus = body.status ?? (existing.status as OrderStatus);
  if (!canTransitionOrderStatus(existing.status as OrderStatus, nextStatus)) {
    return NextResponse.json(
      {
        error: `Invalid order workflow transition from "${existing.status}" to "${nextStatus}".`,
      },
      { status: 409 }
    );
  }

  const { error: rpcError } = await supabase.rpc(
    'transition_order_status_atomic',
    {
      p_order_id: id,
      p_shop_id: shop.id,
      p_next_status: nextStatus,
      p_next_payment_status: body.paymentStatus ?? null,
    }
  );

  if (rpcError) {
    const status = rpcError.message.includes('INVALID_TRANSITION') ? 409 : 500;
    return NextResponse.json({ error: rpcError.message }, { status });
  }

  const { data: updated, error: reloadError } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('id', id)
    .eq('shop_id', shop.id)
    .single();

  if (reloadError || !updated) {
    return NextResponse.json(
      { error: reloadError?.message ?? 'Unable to reload updated order.' },
      { status: 500 }
    );
  }

  // Broadcast status update on the token-hashed Realtime channel without exposing orders table
  const adminClient = createSupabaseAdminClient();
  if (adminClient && updated.tracking_token_hash) {
    const channel = adminClient.channel(
      `order-track:${updated.tracking_token_hash}`
    );
    await channel.send({
      type: 'broadcast',
      event: 'status_updated',
      payload: {
        status: updated.status,
        paymentStatus: updated.payment_status,
        updatedAt: updated.updated_at,
      },
    });
    await adminClient.removeChannel(channel);
  }

  const items = Array.isArray(updated.order_items) ? updated.order_items : [];
  return NextResponse.json({ order: mapOrderRow(updated, items) });
}
