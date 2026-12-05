'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { useStorefrontRealtime } from '@/hooks/useRealtime';
import { useDemoShop } from '@/hooks/useShopDemoState';
import { mapProductRow, mapShopRow } from '@/lib/data/mappers';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { DataSource, Product, Shop } from '@/types';

interface StorefrontContextValue {
  shops: Shop[];
  shop: Shop | null;
  selectedShopId: string | 'all';
  setSelectedShopId: (id: string | 'all') => void;
  products: Product[];
  source: DataSource;
  error: string | null;
  isRefreshing: boolean;
  refreshStorefront: () => Promise<void>;
}

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

interface StorefrontProviderProps {
  initialShops: Shop[];
  initialProducts: Product[];
  source: DataSource;
  initialError?: string | null;
  children: ReactNode;
}

export function StorefrontProvider({
  initialShops,
  initialProducts,
  source,
  initialError = null,
  children,
}: StorefrontProviderProps) {
  const router = useRouter();
  const demo = useDemoShop();
  const [shops, setShops] = useState<Shop[]>(initialShops);
  const [selectedShopId, setSelectedShopId] = useState<string | 'all'>(
    initialShops.length === 1 ? initialShops[0].id : 'all'
  );
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [error, setError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchLatestShops = useCallback(async (): Promise<Shop[]> => {
    if (source !== 'supabase') return [];
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return [];

    const { data, error: shopsError } = await supabase
      .from('shops')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (shopsError) {
      setError(shopsError.message);
      return [];
    }

    const mapped = (data ?? []).map(mapShopRow);
    setShops(mapped);
    setError(null);
    return mapped;
  }, [source]);

  const fetchLatestProducts = useCallback(
    async (targetShops?: Shop[]) => {
      if (source !== 'supabase') return;
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;

      const activeShops = targetShops ?? shops;
      const shopIds = activeShops.map((s) => s.id);
      if (shopIds.length === 0) {
        setProducts([]);
        return;
      }

      const { data, error: productsError } = await supabase
        .from('products')
        .select('*')
        .in('shop_id', shopIds)
        .eq('is_available', true)
        .order('created_at', { ascending: true });

      if (productsError) {
        setError(productsError.message);
        return;
      }

      setProducts((data ?? []).map(mapProductRow));
      setError(null);
    },
    [source, shops]
  );

  const refreshStorefront = useCallback(async () => {
    router.refresh();
    if (source !== 'supabase') {
      return;
    }

    setIsRefreshing(true);
    try {
      const latestShops = await fetchLatestShops();
      await fetchLatestProducts(latestShops);
    } finally {
      setIsRefreshing(false);
    }
  }, [source, router, fetchLatestShops, fetchLatestProducts]);

  useStorefrontRealtime(
    shops[0]?.id ?? null,
    source === 'supabase',
    () => {
      void fetchLatestShops().then((latest) => fetchLatestProducts(latest));
    },
    () => {
      void fetchLatestProducts();
    }
  );

  const activeShops = useMemo(
    () => (source === 'sample' ? [demo.shop] : shops),
    [source, demo.shop, shops]
  );

  const activeProducts = useMemo(
    () =>
      source === 'sample'
        ? demo.products.filter((p) => p.isAvailable)
        : products,
    [source, demo.products, products]
  );

  const primaryShop = useMemo(() => {
    if (selectedShopId !== 'all') {
      const match = activeShops.find((s) => s.id === selectedShopId);
      if (match) return match;
    }
    return activeShops[0] ?? null;
  }, [activeShops, selectedShopId]);

  const value = useMemo<StorefrontContextValue>(
    () => ({
      shops: activeShops,
      shop: primaryShop,
      selectedShopId,
      setSelectedShopId,
      products: activeProducts,
      source,
      error,
      isRefreshing,
      refreshStorefront,
    }),
    [
      activeShops,
      primaryShop,
      selectedShopId,
      activeProducts,
      source,
      error,
      isRefreshing,
      refreshStorefront,
    ]
  );

  return (
    <StorefrontContext.Provider value={value}>
      {children}
    </StorefrontContext.Provider>
  );
}

export function useStorefront(): StorefrontContextValue {
  const ctx = useContext(StorefrontContext);
  if (!ctx) {
    throw new Error('useStorefront must be used within a StorefrontProvider');
  }
  return ctx;
}
