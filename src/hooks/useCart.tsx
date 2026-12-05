'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { SAMPLE_SHOP } from '@/lib/data/sample-data';
import {
  getMaxOrderableQuantity,
  isProductOrderable,
} from '@/lib/orders/workflow';
import type { CartItem, Product } from '@/types';

const CART_STORAGE_KEY = 'roommart_cart_v1';
const EMPTY_CART: CartItem[] = [];

let cachedCart: CartItem[] = EMPTY_CART;
let cartInitialized = false;
const cartListeners = new Set<() => void>();

function readCartFromStorage(): CartItem[] {
  if (typeof window === 'undefined') return EMPTY_CART;
  try {
    const saved = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!saved) return EMPTY_CART;
    const parsed = JSON.parse(saved) as CartItem[];
    if (!Array.isArray(parsed)) return EMPTY_CART;
    return parsed.filter(
      (entry) =>
        entry &&
        entry.product &&
        typeof entry.product.id === 'string' &&
        Number.isInteger(entry.quantity) &&
        entry.quantity > 0
    );
  } catch {
    return EMPTY_CART;
  }
}

function getCartSnapshot(): CartItem[] {
  if (!cartInitialized && typeof window !== 'undefined') {
    cachedCart = readCartFromStorage();
    cartInitialized = true;
  }
  return cachedCart;
}

function getServerCartSnapshot(): CartItem[] {
  return EMPTY_CART;
}

function subscribeCart(listener: () => void): () => void {
  cartListeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === CART_STORAGE_KEY) {
      cachedCart = readCartFromStorage();
      cartInitialized = true;
      listener();
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }

  return () => {
    cartListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function commitCartUpdate(updater: (prev: CartItem[]) => CartItem[]) {
  const next = updater(getCartSnapshot());
  cachedCart = next;
  cartInitialized = true;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  cartListeners.forEach((listener) => listener());
}

const emptySubscribe = () => () => { };

interface CartContextValue {
  shopId: string;
  items: CartItem[];
  totalItems: number;
  subtotalInr: number;
  isHydrated: boolean;
  addItem: (
    product: Product,
    quantity?: number
  ) => { ok: boolean; error?: string };
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  replaceItems: (nextItems: CartItem[]) => void;
  clearCart: () => void;
  getItemQuantity: (productId: string) => number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getServerCartSnapshot
  );
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const addItem = useCallback(
    (product: Product, quantity = 1): { ok: boolean; error?: string } => {
      if (!isProductOrderable(product)) {
        return {
          ok: false,
          error: `"${product.name}" is currently sold out.`,
        };
      }

      if (!Number.isInteger(quantity) || quantity <= 0) {
        return { ok: false, error: 'Quantity must be a positive whole number.' };
      }

      const maxQty = getMaxOrderableQuantity(product);
      const existing = getCartSnapshot().find(
        (entry) => entry.product.id === product.id
      );
      const currentQty = existing ? existing.quantity : 0;

      if (currentQty + quantity > maxQty) {
        return {
          ok: false,
          error:
            product.stockQuantity !== null && product.stockQuantity !== undefined
              ? `Only ${product.stockQuantity} left in stock for "${product.name}".`
              : `Maximum ${maxQty} units allowed per item.`,
        };
      }

      commitCartUpdate((prev) => {
        // Scope cart cleanly to a single shop when adding from a different shop
        const sameShopItems = prev.filter(
          (entry) => entry.product.shopId === product.shopId
        );
        const match = sameShopItems.find(
          (entry) => entry.product.id === product.id
        );
        if (match) {
          return sameShopItems.map((entry) =>
            entry.product.id === product.id
              ? { ...entry, product, quantity: entry.quantity + quantity }
              : entry
          );
        }
        return [...sameShopItems, { product, quantity }];
      });

      return { ok: true };
    },
    []
  );

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      commitCartUpdate((prev) =>
        prev.filter((entry) => entry.product.id !== productId)
      );
      return;
    }

    commitCartUpdate((prev) =>
      prev.map((entry) => {
        if (entry.product.id !== productId) return entry;
        const maxQty = getMaxOrderableQuantity(entry.product);
        if (maxQty <= 0) return entry;
        return { ...entry, quantity: Math.min(quantity, maxQty) };
      })
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
    commitCartUpdate((prev) =>
      prev.filter((entry) => entry.product.id !== productId)
    );
  }, []);

  const replaceItems = useCallback((nextItems: CartItem[]) => {
    commitCartUpdate(() => nextItems);
  }, []);

  const clearCart = useCallback(() => {
    commitCartUpdate(() => EMPTY_CART);
  }, []);

  const getItemQuantity = useCallback(
    (productId: string) => {
      const match = items.find((entry) => entry.product.id === productId);
      return match ? match.quantity : 0;
    },
    [items]
  );

  const totalItems = useMemo(
    () => items.reduce((sum, entry) => sum + entry.quantity, 0),
    [items]
  );

  const subtotalInr = useMemo(
    () =>
      items.reduce(
        (sum, entry) => sum + entry.product.priceInr * entry.quantity,
        0
      ),
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      shopId: items[0]?.product.shopId ?? SAMPLE_SHOP.id,
      items,
      totalItems,
      subtotalInr,
      isHydrated,
      addItem,
      updateQuantity,
      removeItem,
      replaceItems,
      clearCart,
      getItemQuantity,
    }),
    [
      items,
      totalItems,
      subtotalInr,
      isHydrated,
      addItem,
      updateQuantity,
      removeItem,
      replaceItems,
      clearCart,
      getItemQuantity,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
