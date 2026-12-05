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
  isRoomDeliveryEligible,
  resolveDeliveryMethodForSubtotal,
} from '@/lib/orders/workflow';
import type { CartItem, DeliveryMethod, Product } from '@/types';

const CART_STORAGE_KEY = 'roommart_cart_v1';
const DELIVERY_STORAGE_KEY = 'roommart_delivery_method_v1';
const EMPTY_CART: CartItem[] = [];

interface CartStoreState {
  items: CartItem[];
  deliveryMethod: DeliveryMethod;
  deliveryNotice: string | null;
}

const DEFAULT_STORE_STATE: CartStoreState = {
  items: EMPTY_CART,
  deliveryMethod: 'self_pickup',
  deliveryNotice: null,
};

let cachedState: CartStoreState = DEFAULT_STORE_STATE;
let cartInitialized = false;
const cartListeners = new Set<() => void>();

function computeSubtotal(items: CartItem[]): number {
  return items.reduce(
    (sum, entry) => sum + entry.product.priceInr * entry.quantity,
    0
  );
}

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

function readDeliveryFromStorage(items: CartItem[]): DeliveryMethod {
  if (typeof window === 'undefined') return 'self_pickup';
  try {
    const saved = window.localStorage.getItem(DELIVERY_STORAGE_KEY);
    if (saved === 'room_delivery' && isRoomDeliveryEligible(computeSubtotal(items))) {
      return 'room_delivery';
    }
    return 'self_pickup';
  } catch {
    return 'self_pickup';
  }
}

function getCartStoreSnapshot(): CartStoreState {
  if (!cartInitialized && typeof window !== 'undefined') {
    const items = readCartFromStorage();
    cachedState = {
      items,
      deliveryMethod: readDeliveryFromStorage(items),
      deliveryNotice: null,
    };
    cartInitialized = true;
  }
  return cachedState;
}

function getServerCartSnapshot(): CartStoreState {
  return DEFAULT_STORE_STATE;
}

function subscribeCart(listener: () => void): () => void {
  cartListeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === CART_STORAGE_KEY ||
      event.key === DELIVERY_STORAGE_KEY
    ) {
      const items = readCartFromStorage();
      const prevMethod = cachedState.deliveryMethod;
      const requestedMethod = readDeliveryFromStorage(items);
      const subtotal = computeSubtotal(items);
      const resolved = resolveDeliveryMethodForSubtotal(
        prevMethod === 'room_delivery' ? prevMethod : requestedMethod,
        subtotal
      );

      cachedState = {
        items,
        deliveryMethod: resolved.deliveryMethod,
        deliveryNotice: resolved.autoSwitched
          ? 'Your cart subtotal dropped to ₹80 or less. Delivery switched to Self Pickup automatically.'
          : null,
      };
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

function persistState(state: CartStoreState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.items));
    window.localStorage.setItem(DELIVERY_STORAGE_KEY, state.deliveryMethod);
  } catch {
    // Ignore storage quota errors
  }
}

function commitCartState(
  updater: (prev: CartStoreState) => CartStoreState
) {
  const next = updater(getCartStoreSnapshot());
  cachedState = next;
  cartInitialized = true;
  persistState(next);
  cartListeners.forEach((listener) => listener());
}

const emptySubscribe = () => () => {};

interface CartContextValue {
  shopId: string;
  items: CartItem[];
  totalItems: number;
  subtotalInr: number;
  deliveryMethod: DeliveryMethod;
  isRoomDeliveryAllowed: boolean;
  deliveryNotice: string | null;
  isHydrated: boolean;
  addItem: (
    product: Product,
    quantity?: number
  ) => { ok: boolean; error?: string };
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  replaceItems: (nextItems: CartItem[]) => void;
  clearCart: () => void;
  setDeliveryMethod: (method: DeliveryMethod) => void;
  clearDeliveryNotice: () => void;
  getItemQuantity: (productId: string) => number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(
    subscribeCart,
    getCartStoreSnapshot,
    getServerCartSnapshot
  );
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const applyItemsTransition = useCallback(
    (
      prev: CartStoreState,
      nextItems: CartItem[],
      suppressAutoSwitchNotice = false
    ): CartStoreState => {
      const nextSubtotal = computeSubtotal(nextItems);
      const { deliveryMethod, autoSwitched } = resolveDeliveryMethodForSubtotal(
        prev.deliveryMethod,
        nextSubtotal
      );

      let deliveryNotice = prev.deliveryNotice;
      if (autoSwitched && !suppressAutoSwitchNotice) {
        deliveryNotice =
          'Cart subtotal is ₹80 or below — automatically switched to Self Pickup (Room Delivery requires orders above ₹80).';
      } else if (isRoomDeliveryEligible(nextSubtotal)) {
        deliveryNotice = null;
      }

      return {
        items: nextItems,
        deliveryMethod,
        deliveryNotice,
      };
    },
    []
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
      const currentSnapshot = getCartStoreSnapshot().items;
      const existing = currentSnapshot.find(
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

      commitCartState((prev) => {
        const sameShopItems = prev.items.filter(
          (entry) => entry.product.shopId === product.shopId
        );
        const match = sameShopItems.find(
          (entry) => entry.product.id === product.id
        );
        const nextItems = match
          ? sameShopItems.map((entry) =>
              entry.product.id === product.id
                ? { ...entry, product, quantity: entry.quantity + quantity }
                : entry
            )
          : [...sameShopItems, { product, quantity }];

        return applyItemsTransition(prev, nextItems);
      });

      return { ok: true };
    },
    [applyItemsTransition]
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      commitCartState((prev) => {
        const nextItems =
          !Number.isInteger(quantity) || quantity <= 0
            ? prev.items.filter((entry) => entry.product.id !== productId)
            : prev.items.map((entry) => {
                if (entry.product.id !== productId) return entry;
                const maxQty = getMaxOrderableQuantity(entry.product);
                if (maxQty <= 0) return entry;
                return { ...entry, quantity: Math.min(quantity, maxQty) };
              });

        return applyItemsTransition(prev, nextItems);
      });
    },
    [applyItemsTransition]
  );

  const removeItem = useCallback(
    (productId: string) => {
      commitCartState((prev) => {
        const nextItems = prev.items.filter(
          (entry) => entry.product.id !== productId
        );
        return applyItemsTransition(prev, nextItems);
      });
    },
    [applyItemsTransition]
  );

  const replaceItems = useCallback(
    (nextItems: CartItem[]) => {
      commitCartState((prev) => applyItemsTransition(prev, nextItems));
    },
    [applyItemsTransition]
  );

  const clearCart = useCallback(() => {
    commitCartState(() => ({
      items: EMPTY_CART,
      deliveryMethod: 'self_pickup',
      deliveryNotice: null,
    }));
  }, []);

  const setDeliveryMethod = useCallback((method: DeliveryMethod) => {
    commitCartState((prev) => {
      const subtotal = computeSubtotal(prev.items);
      if (method === 'room_delivery' && !isRoomDeliveryEligible(subtotal)) {
        return {
          ...prev,
          deliveryMethod: 'self_pickup',
          deliveryNotice:
            'Room delivery is only available when your cart subtotal is above ₹80.',
        };
      }
      return {
        ...prev,
        deliveryMethod: method,
        deliveryNotice: null,
      };
    });
  }, []);

  const clearDeliveryNotice = useCallback(() => {
    commitCartState((prev) => ({ ...prev, deliveryNotice: null }));
  }, []);

  const getItemQuantity = useCallback(
    (productId: string) => {
      const match = state.items.find((entry) => entry.product.id === productId);
      return match ? match.quantity : 0;
    },
    [state.items]
  );

  const totalItems = useMemo(
    () => state.items.reduce((sum, entry) => sum + entry.quantity, 0),
    [state.items]
  );

  const subtotalInr = useMemo(
    () => computeSubtotal(state.items),
    [state.items]
  );

  const isRoomDeliveryAllowed = isRoomDeliveryEligible(subtotalInr);

  const value = useMemo<CartContextValue>(
    () => ({
      shopId: state.items[0]?.product.shopId ?? SAMPLE_SHOP.id,
      items: state.items,
      totalItems,
      subtotalInr,
      deliveryMethod: isRoomDeliveryAllowed
        ? state.deliveryMethod
        : 'self_pickup',
      isRoomDeliveryAllowed,
      deliveryNotice: state.deliveryNotice,
      isHydrated,
      addItem,
      updateQuantity,
      removeItem,
      replaceItems,
      clearCart,
      setDeliveryMethod,
      clearDeliveryNotice,
      getItemQuantity,
    }),
    [
      state.items,
      state.deliveryMethod,
      state.deliveryNotice,
      totalItems,
      subtotalInr,
      isRoomDeliveryAllowed,
      isHydrated,
      addItem,
      updateQuantity,
      removeItem,
      replaceItems,
      clearCart,
      setDeliveryMethod,
      clearDeliveryNotice,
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
