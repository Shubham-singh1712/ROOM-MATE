import type {
  DeliveryMethod,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '@/types';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

/**
 * Typed Supabase schema definition aligned with migrations 0001–0003.
 */
export interface Database {
  public: {
    Tables: {
      shops: {
        Row: {
          id: string;
          name: string;
          slug: string;
          owner_id: string;
          description: string | null;
          logo_url: string | null;
          logo_path: string | null;
          contact_phone: string | null;
          address: string | null;
          is_active: boolean;
          is_open: boolean;
          announcement: string | null;
          tagline: string;
          hostel_name: string;
          location_label: string;
          opening_hours: string;
          estimated_delivery_minutes: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          owner_id: string;
          description?: string | null;
          logo_url?: string | null;
          logo_path?: string | null;
          contact_phone?: string | null;
          address?: string | null;
          is_active?: boolean;
          is_open?: boolean;
          announcement?: string | null;
          tagline?: string;
          hostel_name?: string;
          location_label?: string;
          opening_hours?: string;
          estimated_delivery_minutes?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['shops']['Insert']>;
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          shop_id: string;
          name: string;
          description: string | null;
          price: number;
          image_url: string | null;
          image_path: string | null;
          category: string;
          unit_label: string;
          is_available: boolean;
          stock_quantity: number | null;
          is_popular: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          shop_id: string;
          name: string;
          description?: string | null;
          price: number;
          image_url?: string | null;
          image_path?: string | null;
          category: string;
          unit_label?: string;
          is_available?: boolean;
          stock_quantity?: number | null;
          is_popular?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['products']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'products_shop_id_fkey';
            columns: ['shop_id'];
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
        ];
      };
      orders: {
        Row: {
          id: string;
          shop_id: string;
          order_number: string;
          tracking_token_hash: string;
          customer_name: string;
          delivery_method: DeliveryMethod;
          hostel_block: string | null;
          room_number: string | null;
          contact_number: string | null;
          notes: string | null;
          idempotency_key: string | null;
          total_amount: number;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          status: OrderStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          shop_id: string;
          order_number: string;
          tracking_token_hash: string;
          customer_name: string;
          delivery_method?: DeliveryMethod;
          hostel_block?: string | null;
          room_number?: string | null;
          contact_number?: string | null;
          notes?: string | null;
          idempotency_key?: string | null;
          total_amount: number;
          payment_method?: PaymentMethod;
          payment_status?: PaymentStatus;
          status?: OrderStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['orders']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'orders_shop_id_fkey';
            columns: ['shop_id'];
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
        ];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string | null;
          product_name: string;
          unit_price: number;
          quantity: number;
          subtotal: number;
        };
        Insert: {
          id?: string;
          order_id: string;
          product_id?: string | null;
          product_name: string;
          unit_price: number;
          quantity: number;
          subtotal: number;
        };
        Update: Partial<Database['public']['Tables']['order_items']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'order_items_order_id_fkey';
            columns: ['order_id'];
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_order_atomic: {
        Args: {
          p_shop_id: string;
          p_order_number: string;
          p_tracking_token_hash: string;
          p_customer_name: string;
          p_delivery_method: DeliveryMethod;
          p_hostel_block: string | null;
          p_room_number: string | null;
          p_contact_number: string | null;
          p_idempotency_key: string | null;
          p_items: Json;
        };
        Returns: Array<{
          order_id: string;
          order_number: string;
          total_amount: number;
          created_at: string;
        }>;
      };
      transition_order_status_atomic: {
        Args: {
          p_order_id: string;
          p_shop_id: string;
          p_next_status: OrderStatus;
          p_next_payment_status?: PaymentStatus | null;
        };
        Returns: Database['public']['Tables']['orders']['Row'];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
