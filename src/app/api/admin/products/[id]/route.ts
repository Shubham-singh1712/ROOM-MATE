import { NextResponse, type NextRequest } from 'next/server';
import { mapProductRow } from '@/lib/data/mappers';
import { getAuthenticatedSellerShop } from '@/lib/data/shops';
import type { Database } from '@/lib/supabase/database.types';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const ALLOWED_CATEGORIES = new Set([
  'noodles',
  'snacks',
  'drinks',
  'chocolates',
  'biscuits',
]);

function resolveStorageObjectPath(
  explicitPath: string | null | undefined,
  publicUrl: string | null | undefined,
  shopId: string
): string | null {
  if (explicitPath && explicitPath.startsWith(`${shopId}/`)) {
    return explicitPath;
  }
  if (!publicUrl) return null;
  const marker = '/storage/v1/object/public/product-images/';
  const index = publicUrl.indexOf(marker);
  if (index === -1) return null;

  const objectPath = publicUrl.slice(index + marker.length);
  if (!objectPath.startsWith(`${shopId}/`)) return null;
  return objectPath;
}

interface UpdateProductBody {
  name?: string;
  description?: string | null;
  price?: number;
  category?: string;
  unitLabel?: string;
  imageUrl?: string | null;
  imagePath?: string | null;
  isAvailable?: boolean;
  stockQuantity?: number | null;
  isPopular?: boolean;
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext<'/api/admin/products/[id]'>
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

  let body: UpdateProductBody;
  try {
    body = (await request.json()) as UpdateProductBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase client unavailable.' },
      { status: 500 }
    );
  }

  const { data: existing, error: fetchError } = await supabase
    .from('products')
    .select('id, image_url, image_path, stock_quantity, is_available')
    .eq('id', id)
    .eq('shop_id', shop.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  const patch: Database['public']['Tables']['products']['Update'] = {};
  if (typeof body.name === 'string') {
    const trimmed = body.name.trim();
    if (!trimmed || trimmed.length > 80) {
      return NextResponse.json(
        { error: 'Invalid product name.' },
        { status: 400 }
      );
    }
    patch.name = trimmed;
  }
  if (body.description !== undefined) {
    patch.description = body.description ? body.description.trim() : null;
  }
  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0 || price > 100000) {
      return NextResponse.json({ error: 'Invalid price.' }, { status: 400 });
    }
    patch.price = Number(price.toFixed(2));
  }
  if (typeof body.category === 'string') {
    if (!ALLOWED_CATEGORIES.has(body.category)) {
      return NextResponse.json({ error: 'Invalid category.' }, { status: 400 });
    }
    patch.category = body.category;
  }
  if (typeof body.unitLabel === 'string' && body.unitLabel.trim()) {
    patch.unit_label = body.unitLabel.trim();
  }
  if (body.imageUrl !== undefined) {
    patch.image_url = body.imageUrl ? body.imageUrl.trim() : null;
  }
  if (body.imagePath !== undefined) {
    if (body.imagePath === null) {
      patch.image_path = null;
    } else if (body.imagePath.startsWith(`${shop.id}/`)) {
      patch.image_path = body.imagePath.trim();
    }
  }
  if (typeof body.isAvailable === 'boolean') {
    patch.is_available = body.isAvailable;
  }
  if (body.stockQuantity !== undefined) {
    if (body.stockQuantity === null) {
      patch.stock_quantity = null;
    } else {
      const parsedStock = Number(body.stockQuantity);
      if (
        !Number.isInteger(parsedStock) ||
        parsedStock < 0 ||
        parsedStock > 10000
      ) {
        return NextResponse.json(
          { error: 'Stock quantity must be blank or a non-negative integer.' },
          { status: 400 }
        );
      }
      patch.stock_quantity = parsedStock;
      if (parsedStock === 0) {
        patch.is_available = false;
      } else if (existing.stock_quantity === 0 && body.isAvailable === undefined) {
        patch.is_available = true;
      }
    }
  }
  if (
    patch.is_available === true &&
    (patch.stock_quantity === 0 ||
      (patch.stock_quantity === undefined && existing.stock_quantity === 0))
  ) {
    return NextResponse.json(
      { error: 'Increase available quantity above 0 before marking item available.' },
      { status: 400 }
    );
  }
  if (typeof body.isPopular === 'boolean') {
    patch.is_popular = body.isPopular;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json(
      { error: 'No fields provided to update.' },
      { status: 400 }
    );
  }

  const { data: updated, error: updateError } = await supabase
    .from('products')
    .update(patch)
    .eq('id', id)
    .eq('shop_id', shop.id)
    .select('*')
    .single();

  if (updateError || !updated) {
    return NextResponse.json(
      { error: updateError?.message ?? 'Failed to update product.' },
      { status: 500 }
    );
  }

  // Clean up previous Storage object when replaced or removed
  const oldPath = resolveStorageObjectPath(
    existing.image_path,
    existing.image_url,
    shop.id
  );
  const nextPath = resolveStorageObjectPath(
    updated.image_path,
    updated.image_url,
    shop.id
  );
  if (
    (body.imageUrl !== undefined || body.imagePath !== undefined) &&
    oldPath &&
    oldPath !== nextPath
  ) {
    await supabase.storage.from('product-images').remove([oldPath]);
  }

  return NextResponse.json({ product: mapProductRow(updated) });
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext<'/api/admin/products/[id]'>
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

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase client unavailable.' },
      { status: 500 }
    );
  }

  const { data: existing } = await supabase
    .from('products')
    .select('id, image_url, image_path')
    .eq('id', id)
    .eq('shop_id', shop.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  const { error: deleteError } = await supabase
    .from('products')
    .delete()
    .eq('id', id)
    .eq('shop_id', shop.id);

  if (deleteError) {
    return NextResponse.json(
      { error: deleteError.message },
      { status: 500 }
    );
  }

  const oldPath = resolveStorageObjectPath(
    existing.image_path,
    existing.image_url,
    shop.id
  );
  if (oldPath) {
    await supabase.storage.from('product-images').remove([oldPath]);
  }

  return NextResponse.json({ deletedId: id });
}
