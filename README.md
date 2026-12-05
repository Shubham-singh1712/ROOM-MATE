# ROOMMART — Midnight made convenient

Hostel-based convenience store ordering platform built with Next.js 16 (App Router), TypeScript, Tailwind CSS, Lucide React, and Supabase (PostgreSQL, Auth, Storage, Realtime).

## Database Migrations

Apply migrations in order via the Supabase Dashboard **SQL Editor** or Supabase CLI (`supabase db push`):

1. [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) — `shops`, `products`, `orders`, `order_items`, RLS policies, `product-images` Storage bucket, and Realtime publication.
2. [`supabase/migrations/0002_ordering_engine.sql`](supabase/migrations/0002_ordering_engine.sql) — Adds optional `products.stock_quantity`, `orders.idempotency_key`, 7-state `orders.status` constraint (`pending`, `accepted`, `preparing`, `ready`, `completed`, `rejected`, `cancelled`), `create_order_atomic` RPC, and `transition_order_status_atomic` RPC.
3. [`supabase/seed.sql`](supabase/seed.sql) — Optional initial shop and 6 sample products (replace `<SELLER_AUTH_USER_UUID>` with your Auth user's UUID).

## Milestone 3 Ordering & Security Architecture

- **Cart & Revalidation**: Cart state persists in `localStorage`, enforces `isAvailable` and tracked `stockQuantity` limits, and revalidates prices/availability against `/api/cart/revalidate` before checkout.
- **Guest Checkout (`/checkout`)**: Collects Customer Name, Room Number, and optional Contact Number for **CASH AT PICKUP** orders without customer signup, displaying pickup instructions.
- **Atomic Server-Side Order Creation (`POST /api/orders`)**: Validates inputs & rate limits, generates a 192-bit tracking token (storing only its SHA-256 hash), and calls PostgreSQL `create_order_atomic` (`FOR SHARE` on `shops`, `FOR UPDATE` on `products`, server-side prices/totals, duplicate `idempotency_key` guard, and atomic tracked stock decrement).
- **Private Token Tracking (`/track/[token]`)**: Validates tokens via SHA-256 lookup on the server (`GET /api/orders/track/[token]`), returning only customer-safe fields (`orderNumber`, `shopName`, `shopLocation`, items, totals, payment method, status, creation time, pickup instructions) and subscribing to token-hashed Realtime broadcasts.
- **Seller Order Management (`/admin/orders`)**: 6 workflow tabs (`New Orders`, `Accepted`, `Preparing`, `Ready for Pickup`, `Completed`, `Rejected / Cancelled`), confirmation before rejection, server-enforced state transitions (`transition_order_status_atomic` with automatic stock restoration on rejection/cancellation), live Realtime incoming-order alerts, pending badge counter, and muteable Web Audio chime.

## Environment Variables

Copy `.env.example` to `.env.local` and configure:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
NEXT_PUBLIC_DEFAULT_SHOP_SLUG=roommart-main
```

## Scripts

- `npm run dev` — Start development server
- `npm run build` — Run production build
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm test` — Run ordering workflow, validation, and security unit tests
