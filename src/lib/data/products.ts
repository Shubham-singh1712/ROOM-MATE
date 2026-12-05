import { SAMPLE_PRODUCTS } from '@/lib/data/sample-data';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import {
  createSupabasePublicServerClient,
  createSupabaseServerClient,
} from '@/lib/supabase/server';
import type { Product, ServiceResult } from '@/types';
import { mapProductRow } from './mappers';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Fetches all products belonging to a shop ordered by creation time (used by seller dashboard).
 */
export async function getProductsByShopId(
  shopId: string
): Promise<ServiceResult<Product[]>> {
  const { isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    return {
      data: SAMPLE_PRODUCTS.filter((p) => p.shopId === shopId),
      source: 'sample',
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      data: [],
      source: 'supabase',
      error: 'Unable to initialize Supabase server client.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: true });

    if (error) {
      return {
        data: [],
        source: 'supabase',
        error: error.message,
      };
    }

    return {
      data: (data ?? []).map(mapProductRow),
      source: 'supabase',
    };
  } catch (err) {
    return {
      data: [],
      source: 'supabase',
      error:
        err instanceof Error ? err.message : 'Unable to fetch products.',
    };
  }
}

/**
 * Fetches catalog products across active shops for the public storefront
 * (includes sold-out items so zero-stock products display a Sold Out indicator).
 */
export async function getAvailableProductsForShops(
  shopIds: string[]
): Promise<ServiceResult<Product[]>> {
  const { isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    return {
      data: SAMPLE_PRODUCTS.filter((p) => shopIds.includes(p.shopId)),
      source: 'sample',
    };
  }

  if (shopIds.length === 0) {
    return { data: [], source: 'supabase' };
  }

  const supabase = createSupabasePublicServerClient();
  if (!supabase) {
    return {
      data: [],
      source: 'supabase',
      error: 'Unable to initialize Supabase server client.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .in('shop_id', shopIds)
      .order('created_at', { ascending: true });

    if (error) {
      return {
        data: [],
        source: 'supabase',
        error: error.message,
      };
    }

    return {
      data: (data ?? []).map(mapProductRow),
      source: 'supabase',
    };
  } catch (err) {
    return {
      data: [],
      source: 'supabase',
      error:
        err instanceof Error ? err.message : 'Unable to fetch products.',
    };
  }
}

/**
 * Fetches a single product scoped to a shop.
 */
export async function getProductById(
  productId: string,
  shopId: string
): Promise<ServiceResult<Product | null>> {
  const { isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    const match =
      SAMPLE_PRODUCTS.find(
        (item) =>
          item.shopId === shopId &&
          (item.id === productId || item.slug === productId)
      ) ?? null;

    return {
      data: match,
      source: 'sample',
    };
  }

  if (!UUID_REGEX.test(productId)) {
    return {
      data: null,
      source: 'supabase',
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      data: null,
      source: 'supabase',
      error: 'Unable to initialize Supabase server client.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('id', productId)
      .eq('shop_id', shopId)
      .maybeSingle();

    if (error) {
      return {
        data: null,
        source: 'supabase',
        error: error.message,
      };
    }

    return {
      data: data ? mapProductRow(data) : null,
      source: 'supabase',
    };
  } catch (err) {
    return {
      data: null,
      source: 'supabase',
      error: err instanceof Error ? err.message : 'Unable to fetch product.',
    };
  }
}
