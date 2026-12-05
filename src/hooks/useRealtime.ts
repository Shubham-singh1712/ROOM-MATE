'use client';

import { useEffect, useRef, useState } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { getSupabasePublicEnv } from '@/lib/supabase/env';

export type RealtimeConnectionState = 'live' | 'reconnecting';

/**
 * Subscribes to live `shops` and `products` Postgres Changes for active storefront views.
 */
export function useStorefrontRealtime(
  shopId: string | null,
  enabled: boolean,
  onShopUpdated: () => void,
  onProductsUpdated: () => void
) {
  const shopCallbackRef = useRef(onShopUpdated);
  const productsCallbackRef = useRef(onProductsUpdated);

  useEffect(() => {
    shopCallbackRef.current = onShopUpdated;
    productsCallbackRef.current = onProductsUpdated;
  });

  useEffect(() => {
    if (!enabled || !getSupabasePublicEnv().isConfigured) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const channelName = shopId ? `storefront:${shopId}` : 'storefront:active';
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shops',
        },
        () => {
          shopCallbackRef.current();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'products',
        },
        () => {
          productsCallbackRef.current();
        }
      )
      .subscribe();

    const handleResume = () => {
      shopCallbackRef.current();
    };

    window.addEventListener('online', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      window.removeEventListener('online', handleResume);
      window.removeEventListener('focus', handleResume);
      void supabase.removeChannel(channel);
    };
  }, [shopId, enabled]);
}

/**
 * Subscribes to incoming and updated orders for an authenticated seller's shop.
 * Distinguishes INSERT events so the dashboard can trigger notifications cleanly.
 */
export function useAdminOrdersRealtime(
  shopId: string | null,
  enabled: boolean,
  callbacks: {
    onNewOrderInserted: (orderId: string) => void;
    onOrderChanged: () => void;
  }
): RealtimeConnectionState {
  const [connectionState, setConnectionState] =
    useState<RealtimeConnectionState>('live');
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const callbacksRef = useRef(callbacks);

  useEffect(() => {
    callbacksRef.current = callbacks;
  });

  useEffect(() => {
    if (!enabled || !shopId || !getSupabasePublicEnv().isConfigured) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`admin-orders:${shopId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'orders',
          filter: `shop_id=eq.${shopId}`,
        },
        (payload) => {
          const newId =
            payload.new && typeof payload.new.id === 'string'
              ? payload.new.id
              : null;
          if (newId && !seenOrderIdsRef.current.has(newId)) {
            seenOrderIdsRef.current.add(newId);
            callbacksRef.current.onNewOrderInserted(newId);
          } else {
            callbacksRef.current.onOrderChanged();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `shop_id=eq.${shopId}`,
        },
        () => {
          callbacksRef.current.onOrderChanged();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionState('live');
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          setConnectionState('reconnecting');
        }
      });

    const handleReconnectRefresh = () => {
      callbacksRef.current.onOrderChanged();
    };

    window.addEventListener('online', handleReconnectRefresh);

    return () => {
      window.removeEventListener('online', handleReconnectRefresh);
      void supabase.removeChannel(channel);
    };
  }, [shopId, enabled]);

  return connectionState;
}

/**
 * Subscribes to token-scoped broadcast updates for customer order tracking.
 * Automatically refreshes on reconnect and window focus to handle connection interruptions.
 */
export function useOrderTrackingRealtime(
  channelKey: string | null,
  enabled: boolean,
  onStatusUpdated: () => void
): RealtimeConnectionState {
  const [connectionState, setConnectionState] =
    useState<RealtimeConnectionState>('live');
  const callbackRef = useRef(onStatusUpdated);

  useEffect(() => {
    callbackRef.current = onStatusUpdated;
  });

  useEffect(() => {
    if (!enabled || !channelKey || !getSupabasePublicEnv().isConfigured) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`order-track:${channelKey}`)
      .on('broadcast', { event: 'status_updated' }, () => {
        callbackRef.current();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionState('live');
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          setConnectionState('reconnecting');
        }
      });

    const handleResume = () => {
      callbackRef.current();
    };

    window.addEventListener('online', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      window.removeEventListener('online', handleResume);
      window.removeEventListener('focus', handleResume);
      void supabase.removeChannel(channel);
    };
  }, [channelKey, enabled]);

  return connectionState;
}
