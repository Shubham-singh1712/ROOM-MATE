export type ProductCategory =
  | 'noodles'
  | 'snacks'
  | 'drinks'
  | 'chocolates'
  | 'biscuits';

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type PaymentMethod = 'cash_on_pickup';
export type PaymentStatus = 'pending' | 'paid' | 'cancelled';
export type DeliveryMethod = 'self_pickup' | 'room_delivery';

export type DataSource = 'sample' | 'supabase';

export interface Shop {
  id: string;
  slug: string;
  name: string;
  ownerId?: string;
  description: string | null;
  logoUrl: string | null;
  logoPath: string | null;
  contactPhone: string | null;
  address: string | null;
  tagline: string;
  hostelName: string;
  locationLabel: string;
  isActive: boolean;
  isOpen: boolean;
  openingHours: string;
  announcement: string | null;
  estimatedDeliveryMinutes: number;
  currency: 'INR';
  createdAt: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  shopId: string;
  name: string;
  slug: string;
  description: string;
  category: ProductCategory;
  priceInr: number;
  unitLabel: string;
  imageUrl: string | null;
  imagePath: string | null;
  isAvailable: boolean;
  stockQuantity: number | null;
  isPopular?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string | null;
  productName: string;
  unitPriceInr: number;
  quantity: number;
  subtotalInr: number;
}

export interface Order {
  id: string;
  shopId: string;
  orderNumber: string;
  trackingToken?: string;
  customerName: string;
  deliveryMethod: DeliveryMethod;
  hostelBlock?: string | null;
  roomNumber: string | null;
  contactNumber: string | null;
  notes?: string | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalAmountInr: number;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Customer-safe order tracking projection returned by verified token lookup.
 * Omits `tracking_token_hash`, `contact_number`, and internal seller notes.
 */
export interface PublicOrderTracking {
  id: string;
  shopId: string;
  shopName: string;
  shopLocation: string;
  orderNumber: string;
  deliveryMethod: DeliveryMethod;
  hostelBlock?: string | null;
  roomNumber?: string | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalAmountInr: number;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  todayOrdersCount: number;
  todayRevenueInr: number;
  pendingOrdersCount: number;
  availableProductsCount: number;
  totalProductsCount: number;
}

export interface ServiceResult<T> {
  data: T;
  source: DataSource;
  error?: string | null;
}
