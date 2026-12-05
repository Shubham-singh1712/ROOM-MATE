'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  SAMPLE_ORDERS,
  SAMPLE_PRODUCTS,
  SAMPLE_SHOP,
} from '@/lib/data/sample-data';
import type { Order, OrderStatus, Product, Shop } from '@/types';

const DEMO_STATE_STORAGE_KEY = 'roommart_demo_state_v1';

interface DemoStoreState {
  shop: Shop;
  products: Product[];
  orders: Order[];
}

interface PersistedDemoPatch {
  isOpen?: boolean;
  announcement?: string | null;
  openingHours?: string;
  products?: Product[];
  orders?: Order[];
}

const DEFAULT_DEMO_STATE: DemoStoreState = {
  shop: SAMPLE_SHOP,
  products: SAMPLE_PRODUCTS,
  orders: SAMPLE_ORDERS,
};

let cachedDemoState: DemoStoreState = DEFAULT_DEMO_STATE;
let demoInitialized = false;
const demoListeners = new Set<() => void>();

function readDemoStateFromStorage(): DemoStoreState {
  if (typeof window === 'undefined') return DEFAULT_DEMO_STATE;
  try {
    const raw = window.localStorage.getItem(DEMO_STATE_STORAGE_KEY);
    if (!raw) return DEFAULT_DEMO_STATE;
    const parsed = JSON.parse(raw) as PersistedDemoPatch;
    return {
      shop: {
        ...SAMPLE_SHOP,
        isOpen:
          typeof parsed.isOpen === 'boolean'
            ? parsed.isOpen
            : SAMPLE_SHOP.isOpen,
        announcement:
          parsed.announcement !== undefined
            ? parsed.announcement
            : SAMPLE_SHOP.announcement,
        openingHours: parsed.openingHours ?? SAMPLE_SHOP.openingHours,
      },
      products:
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : SAMPLE_PRODUCTS,
      orders:
        Array.isArray(parsed.orders) && parsed.orders.length > 0
          ? parsed.orders
          : SAMPLE_ORDERS,
    };
  } catch {
    return DEFAULT_DEMO_STATE;
  }
}

function getDemoSnapshot(): DemoStoreState {
  if (!demoInitialized && typeof window !== 'undefined') {
    cachedDemoState = readDemoStateFromStorage();
    demoInitialized = true;
  }
  return cachedDemoState;
}

function getServerDemoSnapshot(): DemoStoreState {
  return DEFAULT_DEMO_STATE;
}

function subscribeDemoState(listener: () => void): () => void {
  demoListeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === DEMO_STATE_STORAGE_KEY) {
      cachedDemoState = readDemoStateFromStorage();
      demoInitialized = true;
      listener();
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }

  return () => {
    demoListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function commitDemoUpdate(updater: (prev: DemoStoreState) => DemoStoreState) {
  const next = updater(getDemoSnapshot());
  cachedDemoState = next;
  demoInitialized = true;

  if (typeof window !== 'undefined') {
    try {
      const payload: PersistedDemoPatch = {
        isOpen: next.shop.isOpen,
        announcement: next.shop.announcement,
        openingHours: next.shop.openingHours,
        products: next.products,
        orders: next.orders,
      };
      window.localStorage.setItem(
        DEMO_STATE_STORAGE_KEY,
        JSON.stringify(payload)
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  demoListeners.forEach((listener) => listener());
}

interface DemoShopContextValue {
  shop: Shop;
  products: Product[];
  orders: Order[];
  toggleShopOpen: () => void;
  setShopOpen: (open: boolean) => void;
  updateShopSettings: (patch: {
    name?: string;
    hostelName?: string;
    locationLabel?: string;
    openingHours?: string;
    announcement?: string | null;
  }) => void;
  toggleProductAvailability: (productId: string) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  resetDemoData: () => void;
}

const DemoShopContext = createContext<DemoShopContextValue | null>(null);

export function DemoShopProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(
    subscribeDemoState,
    getDemoSnapshot,
    getServerDemoSnapshot
  );

  const toggleShopOpen = useCallback(() => {
    commitDemoUpdate((prev) => ({
      ...prev,
      shop: { ...prev.shop, isOpen: !prev.shop.isOpen },
    }));
  }, []);

  const setShopOpen = useCallback((open: boolean) => {
    commitDemoUpdate((prev) => ({
      ...prev,
      shop: { ...prev.shop, isOpen: open },
    }));
  }, []);

  const updateShopSettings = useCallback(
    (patch: {
      name?: string;
      hostelName?: string;
      locationLabel?: string;
      openingHours?: string;
      announcement?: string | null;
    }) => {
      commitDemoUpdate((prev) => ({
        ...prev,
        shop: { ...prev.shop, ...patch },
      }));
    },
    []
  );

  const toggleProductAvailability = useCallback((productId: string) => {
    commitDemoUpdate((prev) => ({
      ...prev,
      products: prev.products.map((product) =>
        product.id === productId
          ? { ...product, isAvailable: !product.isAvailable }
          : product
      ),
    }));
  }, []);

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      commitDemoUpdate((prev) => ({
        ...prev,
        orders: prev.orders.map((order) =>
          order.id === orderId ? { ...order, status } : order
        ),
      }));
    },
    []
  );

  const resetDemoData = useCallback(() => {
    cachedDemoState = DEFAULT_DEMO_STATE;
    demoInitialized = true;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(DEMO_STATE_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    demoListeners.forEach((listener) => listener());
  }, []);

  const value = useMemo<DemoShopContextValue>(
    () => ({
      shop: state.shop,
      products: state.products,
      orders: state.orders,
      toggleShopOpen,
      setShopOpen,
      updateShopSettings,
      toggleProductAvailability,
      updateOrderStatus,
      resetDemoData,
    }),
    [
      state.shop,
      state.products,
      state.orders,
      toggleShopOpen,
      setShopOpen,
      updateShopSettings,
      toggleProductAvailability,
      updateOrderStatus,
      resetDemoData,
    ]
  );

  return (
    <DemoShopContext.Provider value={value}>
      {children}
    </DemoShopContext.Provider>
  );
}

export function useDemoShop(): DemoShopContextValue {
  const ctx = useContext(DemoShopContext);
  if (!ctx) {
    throw new Error('useDemoShop must be used within a DemoShopProvider');
  }
  return ctx;
}
