import type { User } from '@supabase/supabase-js';
import { SITE_CONFIG } from '@/config/site';
import { SAMPLE_SHOP } from '@/lib/data/sample-data';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import {
  createSupabasePublicServerClient,
  createSupabaseServerClient,
} from '@/lib/supabase/server';
import type { DataSource, ServiceResult, Shop } from '@/types';
import { mapShopRow } from './mappers';

/**
 * Fetches all active seller-created shops for the public storefront.
 * Falls back to SAMPLE_SHOP only when Supabase env credentials are absent.
 */
export async function getActivePublicShops(): Promise<ServiceResult<Shop[]>> {
  const { isConfigured, configError } = getSupabasePublicEnv();
  if (!isConfigured) {
    return {
      data: [SAMPLE_SHOP],
      source: 'sample',
      error: configError,
    };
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
      .from('shops')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (error) {
      return {
        data: [],
        source: 'supabase',
        error: error.message,
      };
    }

    return {
      data: (data ?? []).map(mapShopRow),
      source: 'supabase',
    };
  } catch (err) {
    return {
      data: [],
      source: 'supabase',
      error:
        err instanceof Error
          ? err.message
          : 'Unable to reach Supabase right now.',
    };
  }
}

/**
 * Fetches a single published shop by slug (or the first active shop if none matches).
 */
export async function getPublicShopBySlug(
  slug: string = SITE_CONFIG.defaultShopSlug
): Promise<ServiceResult<Shop | null>> {
  const activeResult = await getActivePublicShops();
  if (activeResult.error) {
    return {
      data: null,
      source: activeResult.source,
      error: activeResult.error,
    };
  }

  const matched =
    activeResult.data.find((shop) => shop.slug === slug) ??
    activeResult.data[0] ??
    null;

  return {
    data: matched,
    source: activeResult.source,
  };
}

export interface SellerShopContext {
  user: User | null;
  shop: Shop | null;
  source: DataSource;
  error: string | null;
}

/**
 * Verifies the authenticated Supabase user on the server and fetches their owned shop.
 * Enforces ownership at both application and RLS levels.
 */
export async function getAuthenticatedSellerShop(): Promise<SellerShopContext> {
  const { isConfigured, configError } = getSupabasePublicEnv();
  if (!isConfigured) {
    return {
      user: null,
      shop: SAMPLE_SHOP,
      source: 'sample',
      error: configError,
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      user: null,
      shop: null,
      source: 'supabase',
      error: 'Unable to initialize Supabase server client.',
    };
  }

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        user: null,
        shop: null,
        source: 'supabase',
        error: authError?.message ?? null,
      };
    }

    const { data: shopRow, error: shopError } = await supabase
      .from('shops')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (shopError) {
      return {
        user,
        shop: null,
        source: 'supabase',
        error: shopError.message,
      };
    }

    return {
      user,
      shop: shopRow ? mapShopRow(shopRow) : null,
      source: 'supabase',
      error: null,
    };
  } catch (err) {
    return {
      user: null,
      shop: null,
      source: 'supabase',
      error:
        err instanceof Error
          ? err.message
          : 'Unable to verify seller session.',
    };
  }
}
