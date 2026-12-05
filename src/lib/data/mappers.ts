import type { Database } from '@/lib/supabase/database.types';
import type {
  DeliveryMethod,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductCategory,
  PublicOrderTracking,
  Shop,
} from '@/types';

type ShopRow = Database['public']['Tables']['shops']['Row'];
type ProductRow = Database['public']['Tables']['products']['Row'];
type OrderRow = Database['public']['Tables']['orders']['Row'];
type OrderItemRow = Database['public']['Tables']['order_items']['Row'];

const VALID_CATEGORIES = new Set<ProductCategory>([
  'noodles',
  'snacks',
  'drinks',
  'chocolates',
  'biscuits',
]);

function normalizeCategory(raw: string): ProductCategory {
  if (VALID_CATEGORIES.has(raw as ProductCategory)) {
    return raw as ProductCategory;
  }
  return 'snacks';
}

export function mapShopRow(row: ShopRow): Shop {
  const displayName = row.name || row.hostel_name;
  const displayAddress = row.address ?? row.location_label;

  return {
    id: row.id,
    slug: row.slug,
    name: displayName,
    ownerId: row.owner_id,
    description: row.description,
    logoUrl: row.logo_url,
    logoPath: row.logo_path,
    contactPhone: row.contact_phone,
    address: displayAddress,
    tagline: row.tagline,
    hostelName: displayName,
    locationLabel: displayAddress || 'Hostel Store',
    isActive: row.is_active,
    isOpen: row.is_open,
    openingHours: row.opening_hours,
    announcement: row.announcement,
    estimatedDeliveryMinutes: row.estimated_delivery_minutes,
    currency: 'INR',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapProductRow(row: ProductRow): Product {
  return {
    id: row.id,
    shopId: row.shop_id,
    name: row.name,
    slug: row.id,
    description: row.description ?? '',
    category: normalizeCategory(row.category),
    priceInr: Number(row.price),
    unitLabel: row.unit_label,
    imageUrl: row.image_url,
    imagePath: row.image_path,
    isAvailable: row.is_available,
    stockQuantity: row.stock_quantity,
    isPopular: row.is_popular,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapOrderItemRow(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    productId: row.product_id,
    productName: row.product_name,
    unitPriceInr: Number(row.unit_price),
    quantity: row.quantity,
    subtotalInr: Number(row.subtotal),
  };
}

export function mapOrderRow(
  row: OrderRow,
  items: OrderItemRow[] = []
): Order {
  const deliveryMethod: DeliveryMethod =
    row.delivery_method === 'room_delivery' ? 'room_delivery' : 'self_pickup';

  return {
    id: row.id,
    shopId: row.shop_id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    deliveryMethod,
    hostelBlock: row.hostel_block,
    roomNumber: row.room_number,
    contactNumber: row.contact_number,
    notes: row.notes,
    status: row.status as OrderStatus,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    totalAmountInr: Number(row.total_amount),
    items: items.map(mapOrderItemRow),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapPublicOrderTracking(
  row: OrderRow,
  items: OrderItemRow[] = [],
  shopMeta?: { name: string; locationLabel: string }
): PublicOrderTracking {
  const deliveryMethod: DeliveryMethod =
    row.delivery_method === 'room_delivery' ? 'room_delivery' : 'self_pickup';

  return {
    id: row.id,
    shopId: row.shop_id,
    shopName: shopMeta?.name ?? 'ROOMMART',
    shopLocation: shopMeta?.locationLabel ?? 'Hostel Store',
    orderNumber: row.order_number,
    deliveryMethod,
    hostelBlock: deliveryMethod === 'room_delivery' ? row.hostel_block : null,
    roomNumber: deliveryMethod === 'room_delivery' ? row.room_number : null,
    status: row.status as OrderStatus,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    totalAmountInr: Number(row.total_amount),
    items: items.map(mapOrderItemRow),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
