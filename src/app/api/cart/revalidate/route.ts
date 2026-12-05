import { NextResponse } from 'next/server';
import { mapProductRow } from '@/lib/data/mappers';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Product } from '@/types';

interface RevalidateBody {
  shopId?: string;
  items?: Array<{
    productId?: string;
    quantity?: number;
    expectedPriceInr?: number;
  }>;
}

export interface RevalidatedCartItem {
  product: Product;
  quantity: number;
}

export async function POST(request: Request) {
  const { isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503 }
    );
  }

  let body: RevalidateBody;
  try {
    body = (await request.json()) as RevalidateBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const shopId = body.shopId?.trim();
  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (!shopId) {
    return NextResponse.json({ error: 'shopId is required.' }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase server client unavailable.' },
      { status: 500 }
    );
  }

  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('id, is_open')
    .eq('id', shopId)
    .maybeSingle();

  if (shopError || !shop) {
    return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });
  }

  if (rawItems.length === 0) {
    return NextResponse.json({
      shopIsOpen: shop.is_open,
      validItems: [],
      issues: [],
      serverSubtotalInr: 0,
    });
  }

  const productIds = Array.from(
    new Set(
      rawItems
        .map((item) => item.productId?.trim())
        .filter((id): id is string => Boolean(id))
    )
  );

  const { data: dbProducts, error: productsError } = await supabase
    .from('products')
    .select('*')
    .eq('shop_id', shopId)
    .in('id', productIds);

  if (productsError) {
    return NextResponse.json(
      { error: 'Unable to validate cart products.' },
      { status: 500 }
    );
  }

  const productMap = new Map((dbProducts ?? []).map((p) => [p.id, mapProductRow(p)]));
  const validItems: RevalidatedCartItem[] = [];
  const issues: string[] = [];
  let serverSubtotalInr = 0;

  for (const entry of rawItems) {
    const productId = entry.productId?.trim();
    const requestedQty = Number(entry.quantity);
    if (!productId || !Number.isInteger(requestedQty) || requestedQty <= 0) {
      issues.push('Removed an invalid item from your cart.');
      continue;
    }

    const liveProduct = productMap.get(productId);
    if (!liveProduct) {
      issues.push('One item is no longer available in this store and was removed.');
      continue;
    }

    if (!liveProduct.isAvailable) {
      issues.push(`"${liveProduct.name}" is now sold out and was removed from your cart.`);
      continue;
    }

    if (
      liveProduct.stockQuantity !== null &&
      liveProduct.stockQuantity <= 0
    ) {
      issues.push(`"${liveProduct.name}" is out of stock and was removed from your cart.`);
      continue;
    }

    let finalQty = Math.min(requestedQty, 50);
    if (
      liveProduct.stockQuantity !== null &&
      finalQty > liveProduct.stockQuantity
    ) {
      finalQty = liveProduct.stockQuantity;
      issues.push(
        `Only ${liveProduct.stockQuantity} unit(s) left for "${liveProduct.name}". Quantity adjusted.`
      );
    }

    if (
      typeof entry.expectedPriceInr === 'number' &&
      entry.expectedPriceInr !== liveProduct.priceInr
    ) {
      issues.push(
        `Price for "${liveProduct.name}" updated to ₹${liveProduct.priceInr}.`
      );
    }

    validItems.push({ product: liveProduct, quantity: finalQty });
    serverSubtotalInr = Number(
      (serverSubtotalInr + liveProduct.priceInr * finalQty).toFixed(2)
    );
  }

  return NextResponse.json({
    shopIsOpen: shop.is_open,
    validItems,
    issues,
    serverSubtotalInr,
  });
}
