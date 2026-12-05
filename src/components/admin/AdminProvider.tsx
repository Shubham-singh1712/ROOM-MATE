'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  useAdminOrdersRealtime,
  type RealtimeConnectionState,
} from '@/hooks/useRealtime';
import { useDemoShop } from '@/hooks/useShopDemoState';
import { mapOrderRow } from '@/lib/data/mappers';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { playNewOrderChime } from '@/lib/utils/sound';
import type {
  DataSource,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductCategory,
  Shop,
} from '@/types';

const MUTE_STORAGE_KEY = 'roommart_admin_muted_v1';

let cachedMuted = false;
let muteInitialized = false;
const muteListeners = new Set<() => void>();

function getMuteSnapshot(): boolean {
  if (!muteInitialized && typeof window !== 'undefined') {
    try {
      cachedMuted = window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      cachedMuted = false;
    }
    muteInitialized = true;
  }
  return cachedMuted;
}

function getServerMuteSnapshot(): boolean {
  return false;
}

function subscribeMute(listener: () => void): () => void {
  muteListeners.add(listener);
  return () => {
    muteListeners.delete(listener);
  };
}

function toggleMuteStore() {
  cachedMuted = !getMuteSnapshot();
  muteInitialized = true;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, String(cachedMuted));
    } catch {
      // Ignore storage errors
    }
  }
  muteListeners.forEach((listener) => listener());
}

export interface ProductInput {
  name: string;
  description: string;
  price: number;
  category: ProductCategory;
  unitLabel: string;
  imageUrl: string | null;
  imagePath: string | null;
  isAvailable: boolean;
  stockQuantity: number | null;
  isPopular: boolean;
}

export interface ShopUpdateInput {
  name?: string;
  description?: string | null;
  contactPhone?: string | null;
  address?: string | null;
  openingHours?: string;
  announcement?: string | null;
  isActive?: boolean;
  logoUrl?: string | null;
  logoPath?: string | null;
}

interface AdminContextValue {
  shop: Shop;
  products: Product[];
  orders: Order[];
  pendingCount: number;
  newOrderAlert: Order | null;
  isMuted: boolean;
  realtimeState: RealtimeConnectionState;
  source: DataSource;
  userEmail: string | null;
  isMutating: boolean;
  actionError: string | null;
  clearActionError: () => void;
  dismissNewOrderAlert: () => void;
  toggleMute: () => void;
  toggleShopOpen: () => Promise<void>;
  updateShopSettings: (patch: ShopUpdateInput) => Promise<boolean>;
  uploadShopLogo: (
    file: File
  ) => Promise<{ logoUrl: string; logoPath: string } | null>;
  toggleProductAvailability: (product: Product) => Promise<void>;
  createProduct: (input: ProductInput) => Promise<boolean>;
  updateProduct: (
    productId: string,
    input: Partial<ProductInput>
  ) => Promise<boolean>;
  deleteProduct: (productId: string) => Promise<boolean>;
  uploadProductImage: (
    file: File
  ) => Promise<{ imageUrl: string; imagePath: string } | null>;
  updateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    paymentStatus?: PaymentStatus
  ) => Promise<void>;
  refreshOrders: () => Promise<void>;
  logout: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

interface AdminProviderProps {
  initialShop: Shop;
  initialProducts: Product[];
  initialOrders: Order[];
  userEmail: string | null;
  source: DataSource;
  children: ReactNode;
}

export function AdminProvider({
  initialShop,
  initialProducts,
  initialOrders,
  userEmail,
  source,
  children,
}: AdminProviderProps) {
  const router = useRouter();
  const demo = useDemoShop();

  const [shop, setShop] = useState<Shop>(initialShop);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [newOrderAlert, setNewOrderAlert] = useState<Order | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isMuted = useSyncExternalStore(
    subscribeMute,
    getMuteSnapshot,
    getServerMuteSnapshot
  );

  const clearActionError = useCallback(() => setActionError(null), []);
  const dismissNewOrderAlert = useCallback(() => setNewOrderAlert(null), []);
  const toggleMute = useCallback(() => {
    toggleMuteStore();
  }, []);

  const refreshOrders = useCallback(async (): Promise<Order[]> => {
    if (source !== 'supabase') return [];
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return [];

    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('shop_id', shop.id)
      .order('created_at', { ascending: false });

    if (error) {
      setActionError(error.message);
      return [];
    }

    const mapped = (data ?? []).map((row) =>
      mapOrderRow(row, Array.isArray(row.order_items) ? row.order_items : [])
    );
    setOrders(mapped);
    return mapped;
  }, [source, shop.id]);

  const handleNewOrderInserted = useCallback(
    async (orderId: string) => {
      const latestOrders = await refreshOrders();
      const inserted = latestOrders.find((o) => o.id === orderId) ?? latestOrders[0];
      if (inserted) {
        setNewOrderAlert(inserted);
      }
      if (!getMuteSnapshot()) {
        playNewOrderChime();
      }
    },
    [refreshOrders]
  );

  const realtimeState = useAdminOrdersRealtime(
    shop.id,
    source === 'supabase',
    {
      onNewOrderInserted: (orderId) => {
        void handleNewOrderInserted(orderId);
      },
      onOrderChanged: () => {
        void refreshOrders();
      },
    }
  );

  const toggleShopOpen = useCallback(async () => {
    if (source === 'sample') {
      demo.toggleShopOpen();
      return;
    }

    setIsMutating(true);
    setActionError(null);
    try {
      const res = await fetch('/api/admin/shop', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOpen: !shop.isOpen }),
      });
      const json = (await res.json()) as { shop?: Shop; error?: string };
      if (!res.ok || !json.shop) {
        setActionError(json.error ?? 'Failed to update shop status.');
        return;
      }
      setShop(json.shop);
    } catch {
      setActionError('Network error updating shop status.');
    } finally {
      setIsMutating(false);
    }
  }, [source, demo, shop.isOpen]);

  const updateShopSettings = useCallback(
    async (patch: ShopUpdateInput) => {
      if (source === 'sample') {
        demo.updateShopSettings({
          name: patch.name,
          openingHours: patch.openingHours,
          announcement: patch.announcement,
          locationLabel: patch.address ?? undefined,
        });
        return true;
      }

      setIsMutating(true);
      setActionError(null);
      try {
        const res = await fetch('/api/admin/shop', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const json = (await res.json()) as { shop?: Shop; error?: string };
        if (!res.ok || !json.shop) {
          setActionError(json.error ?? 'Failed to update shop settings.');
          return false;
        }
        setShop(json.shop);
        return true;
      } catch {
        setActionError('Network error saving shop settings.');
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [source, demo]
  );

  const uploadShopLogo = useCallback(
    async (
      file: File
    ): Promise<{ logoUrl: string; logoPath: string } | null> => {
      if (source === 'sample') {
        setActionError(
          'Shop logo upload requires Supabase Storage credentials in .env.local.'
        );
        return null;
      }

      setIsMutating(true);
      setActionError(null);
      try {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/admin/shop/logo', {
          method: 'POST',
          body: formData,
        });
        const json = (await res.json()) as {
          logoUrl?: string;
          logoPath?: string;
          error?: string;
        };
        if (!res.ok || !json.logoUrl || !json.logoPath) {
          setActionError(json.error ?? 'Failed to upload shop logo.');
          return null;
        }
        return { logoUrl: json.logoUrl, logoPath: json.logoPath };
      } catch {
        setActionError('Network error uploading shop logo.');
        return null;
      } finally {
        setIsMutating(false);
      }
    },
    [source]
  );

  const toggleProductAvailability = useCallback(
    async (product: Product) => {
      if (source === 'sample') {
        demo.toggleProductAvailability(product.id);
        return;
      }

      setIsMutating(true);
      setActionError(null);
      try {
        const res = await fetch(`/api/admin/products/${product.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isAvailable: !product.isAvailable }),
        });
        const json = (await res.json()) as { product?: Product; error?: string };
        if (!res.ok || !json.product) {
          setActionError(json.error ?? 'Failed to update product.');
          return;
        }
        setProducts((prev) =>
          prev.map((item) => (item.id === product.id ? json.product! : item))
        );
      } catch {
        setActionError('Network error updating product.');
      } finally {
        setIsMutating(false);
      }
    },
    [source, demo]
  );

  const createProduct = useCallback(
    async (input: ProductInput) => {
      if (source === 'sample') {
        setActionError(
          'Creating products requires Supabase credentials in .env.local.'
        );
        return false;
      }

      setIsMutating(true);
      setActionError(null);
      try {
        const res = await fetch('/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const json = (await res.json()) as { product?: Product; error?: string };
        if (!res.ok || !json.product) {
          setActionError(json.error ?? 'Failed to create product.');
          return false;
        }
        setProducts((prev) => [...prev, json.product!]);
        return true;
      } catch {
        setActionError('Network error creating product.');
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [source]
  );

  const updateProduct = useCallback(
    async (productId: string, input: Partial<ProductInput>) => {
      if (source === 'sample') {
        setActionError(
          'Editing products requires Supabase credentials in .env.local.'
        );
        return false;
      }

      setIsMutating(true);
      setActionError(null);
      try {
        const res = await fetch(`/api/admin/products/${productId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const json = (await res.json()) as { product?: Product; error?: string };
        if (!res.ok || !json.product) {
          setActionError(json.error ?? 'Failed to update product.');
          return false;
        }
        setProducts((prev) =>
          prev.map((item) => (item.id === productId ? json.product! : item))
        );
        return true;
      } catch {
        setActionError('Network error updating product.');
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [source]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (source === 'sample') {
        setActionError(
          'Deleting products requires Supabase credentials in .env.local.'
        );
        return false;
      }

      setIsMutating(true);
      setActionError(null);
      try {
        const res = await fetch(`/api/admin/products/${productId}`, {
          method: 'DELETE',
        });
        const json = (await res.json()) as { deletedId?: string; error?: string };
        if (!res.ok) {
          setActionError(json.error ?? 'Failed to delete product.');
          return false;
        }
        setProducts((prev) => prev.filter((item) => item.id !== productId));
        return true;
      } catch {
        setActionError('Network error deleting product.');
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [source]
  );

  const uploadProductImage = useCallback(
    async (
      file: File
    ): Promise<{ imageUrl: string; imagePath: string } | null> => {
      if (source === 'sample') {
        setActionError(
          'Image uploads require Supabase Storage credentials in .env.local.'
        );
        return null;
      }

      setIsMutating(true);
      setActionError(null);
      try {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/admin/products/upload', {
          method: 'POST',
          body: formData,
        });
        const json = (await res.json()) as {
          imageUrl?: string;
          imagePath?: string;
          error?: string;
        };
        if (!res.ok || !json.imageUrl || !json.imagePath) {
          setActionError(json.error ?? 'Failed to upload image.');
          return null;
        }
        return { imageUrl: json.imageUrl, imagePath: json.imagePath };
      } catch {
        setActionError('Network error uploading product image.');
        return null;
      } finally {
        setIsMutating(false);
      }
    },
    [source]
  );

  const updateOrderStatus = useCallback(
    async (
      orderId: string,
      status: OrderStatus,
      paymentStatus?: PaymentStatus
    ) => {
      if (source === 'sample') {
        demo.updateOrderStatus(orderId, status);
        return;
      }

      setIsMutating(true);
      setActionError(null);
      try {
        const res = await fetch(`/api/admin/orders/${orderId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, paymentStatus }),
        });
        const json = (await res.json()) as { order?: Order; error?: string };
        if (!res.ok || !json.order) {
          setActionError(json.error ?? 'Failed to update order status.');
          return;
        }
        setOrders((prev) =>
          prev.map((item) => (item.id === orderId ? json.order! : item))
        );
        setNewOrderAlert((prev) => (prev?.id === orderId ? null : prev));
      } catch {
        setActionError('Network error updating order status.');
      } finally {
        setIsMutating(false);
      }
    },
    [source, demo]
  );

  const logout = useCallback(async () => {
    try {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed to login redirect even if network request fails
    }
    router.push('/admin/login');
    router.refresh();
  }, [router]);

  const activeShop = source === 'sample' ? demo.shop : shop;
  const activeProducts = source === 'sample' ? demo.products : products;
  const activeOrders = source === 'sample' ? demo.orders : orders;

  const pendingCount = useMemo(
    () => activeOrders.filter((o) => o.status === 'pending').length,
    [activeOrders]
  );

  const value = useMemo<AdminContextValue>(
    () => ({
      shop: activeShop,
      products: activeProducts,
      orders: activeOrders,
      pendingCount,
      newOrderAlert,
      isMuted,
      realtimeState,
      source,
      userEmail,
      isMutating,
      actionError,
      clearActionError,
      dismissNewOrderAlert,
      toggleMute,
      toggleShopOpen,
      updateShopSettings,
      uploadShopLogo,
      toggleProductAvailability,
      createProduct,
      updateProduct,
      deleteProduct,
      uploadProductImage,
      updateOrderStatus,
      refreshOrders: async () => {
        await refreshOrders();
      },
      logout,
    }),
    [
      activeShop,
      activeProducts,
      activeOrders,
      pendingCount,
      newOrderAlert,
      isMuted,
      realtimeState,
      source,
      userEmail,
      isMutating,
      actionError,
      clearActionError,
      dismissNewOrderAlert,
      toggleMute,
      toggleShopOpen,
      updateShopSettings,
      uploadShopLogo,
      toggleProductAvailability,
      createProduct,
      updateProduct,
      deleteProduct,
      uploadProductImage,
      updateOrderStatus,
      refreshOrders,
      logout,
    ]
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdminShop(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error('useAdminShop must be used within an AdminProvider');
  }
  return ctx;
}
