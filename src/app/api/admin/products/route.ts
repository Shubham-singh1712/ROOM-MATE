import { NextResponse } from 'next/server';
import { mapProductRow } from '@/lib/data/mappers';
import { getAuthenticatedSellerShop } from '@/lib/data/shops';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const ALLOWED_CATEGORIES = new Set([
  'noodles',
  'snacks',
  'drinks',
  'chocolates',
  'biscuits',
]);

interface CreateProductBody {
  name?: string;
  description?: string;
  price?: number;
  category?: string;
  unitLabel?: string;
  imageUrl?: string | null;
  imagePath?: string | null;
  isAvailable?: boolean;
  stockQuantity?: number | null;
  isPopular?: boolean;
}

export async function POST(request: Request) {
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
      { error: error ?? 'No seller shop found for this account.' },
      { status: 403 }
    );
  }

  let body: CreateProductBody;
  try {
    body = (await request.json()) as CreateProductBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const name = body.name?.trim();
  const price = Number(body.price);
  const category = body.category?.trim() ?? 'snacks';

  if (!name || name.length > 80) {
    return NextResponse.json(
      { error: 'Product name is required (max 80 characters).' },
      { status: 400 }
    );
  }

  if (!Number.isFinite(price) || price < 0 || price > 100000) {
    return NextResponse.json(
      { error: 'Price must be a valid non-negative number.' },
      { status: 400 }
    );
  }

  if (!ALLOWED_CATEGORIES.has(category)) {
    return NextResponse.json(
      { error: 'Invalid product category.' },
      { status: 400 }
    );
  }

  let stockQuantity: number | null = null;
  if (body.stockQuantity !== undefined && body.stockQuantity !== null) {
    const parsedStock = Number(body.stockQuantity);
    if (!Number.isInteger(parsedStock) || parsedStock < 0 || parsedStock > 10000) {
      return NextResponse.json(
        { error: 'Stock quantity must be blank or a non-negative integer.' },
        { status: 400 }
      );
    }
    stockQuantity = parsedStock;
  }

  const safeImagePath =
    body.imagePath && body.imagePath.startsWith(`${shop.id}/`)
      ? body.imagePath.trim()
      : null;

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase client unavailable.' },
      { status: 500 }
    );
  }

  const { data, error: insertError } = await supabase
    .from('products')
    .insert({
      shop_id: shop.id,
      name,
      description: body.description?.trim() || null,
      price: Number(price.toFixed(2)),
      category,
      unit_label: body.unitLabel?.trim() || '1 pack',
      image_url: body.imageUrl?.trim() || null,
      image_path: safeImagePath,
      is_available:
        stockQuantity === 0
          ? false
          : typeof body.isAvailable === 'boolean'
            ? body.isAvailable
            : true,
      stock_quantity: stockQuantity,
      is_popular: Boolean(body.isPopular),
    })
    .select('*')
    .single();

  if (insertError || !data) {
    return NextResponse.json(
      { error: insertError?.message ?? 'Failed to create product.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ product: mapProductRow(data) }, { status: 201 });
}
