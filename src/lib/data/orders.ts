import { SAMPLE_ORDERS, SAMPLE_SHOP } from '@/lib/data/sample-data';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hashTrackingToken } from '@/lib/utils/tracking';
import type { Order, PublicOrderTracking, ServiceResult } from '@/types';
import { mapOrderRow, mapPublicOrderTracking } from './mappers';

/**
 * Fetches orders belonging to a seller's shop using their authenticated session (RLS enforced).
 */
export async function getSellerOrders(
  shopId: string
): Promise<ServiceResult<Order[]>> {
  const { isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    return {
      data: SAMPLE_ORDERS.filter((o) => o.shopId === shopId),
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
      .from('orders')
      .select('*, order_items(*)')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: false });

    if (error) {
      return {
        data: [],
        source: 'supabase',
        error: error.message,
      };
    }

    const mapped = (data ?? []).map((row) => {
      const items = Array.isArray(row.order_items) ? row.order_items : [];
      return mapOrderRow(row, items);
    });

    return {
      data: mapped,
      source: 'supabase',
    };
  } catch (err) {
    return {
      data: [],
      source: 'supabase',
      error:
        err instanceof Error ? err.message : 'Unable to fetch seller orders.',
    };
  }
}

/**
 * Fetches a customer-safe order tracking view using the SHA-256 hash of the raw token.
 * Runs exclusively on the server so `orders` never needs an unrestricted public SELECT policy.
 */
export async function getPublicOrderByTrackingToken(
  rawToken: string
): Promise<ServiceResult<PublicOrderTracking | null>> {
  const trimmedToken = rawToken.trim();
  if (!trimmedToken || trimmedToken.length < 6) {
    return { data: null, source: getSupabasePublicEnv().isConfigured ? 'supabase' : 'sample' };
  }

  const { isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    const sample =
      SAMPLE_ORDERS.find(
        (item) => item.trackingToken?.toLowerCase() === trimmedToken.toLowerCase()
      ) ?? null;

    if (!sample) {
      return { data: null, source: 'sample' };
    }

    return {
      data: {
        id: sample.id,
        shopId: sample.shopId,
        shopName: SAMPLE_SHOP.hostelName,
        shopLocation: SAMPLE_SHOP.locationLabel,
        orderNumber: sample.orderNumber,
        deliveryMethod: sample.deliveryMethod,
        hostelBlock: sample.hostelBlock ?? null,
        roomNumber: sample.roomNumber,
        status: sample.status,
        paymentMethod: sample.paymentMethod,
        paymentStatus: sample.paymentStatus,
        totalAmountInr: sample.totalAmountInr,
        items: sample.items,
        createdAt: sample.createdAt,
        updatedAt: sample.updatedAt,
      },
      source: 'sample',
    };
  }

  const adminClient = createSupabaseAdminClient();
  if (!adminClient) {
    return {
      data: null,
      source: 'supabase',
      error:
        'Server tracking lookup requires SUPABASE_SERVICE_ROLE_KEY in environment variables.',
    };
  }

  try {
    const tokenHash = hashTrackingToken(trimmedToken);
    const { data, error } = await adminClient
      .from('orders')
      .select('*, order_items(*), shops(name, hostel_name, location_label)')
      .eq('tracking_token_hash', tokenHash)
      .maybeSingle();

    if (error) {
      return {
        data: null,
        source: 'supabase',
        error: error.message,
      };
    }

    if (!data) {
      return {
        data: null,
        source: 'supabase',
      };
    }

    const items = Array.isArray(data.order_items) ? data.order_items : [];
    const shopObj =
      data.shops && !Array.isArray(data.shops)
        ? (data.shops as {
            name: string;
            hostel_name: string;
            location_label: string;
          })
        : null;

    return {
      data: mapPublicOrderTracking(data, items, {
        name: shopObj?.hostel_name || shopObj?.name || 'ROOMMART',
        locationLabel: shopObj?.location_label || "Seller's Room",
      }),
      source: 'supabase',
    };
  } catch (err) {
    return {
      data: null,
      source: 'supabase',
      error:
        err instanceof Error
          ? err.message
          : 'Unable to look up order tracking status.',
    };
  }
}
