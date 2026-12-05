# ROOMMART — Seller-Generated Shop Data & Persistent Database Fix Report

## 1. Root Cause of `Could not find the table 'public.shops' in the schema cache`

A direct audit against the configured Supabase project (`qpmxhuwxtzfemngektul.supabase.co`) revealed:

- `GET /rest/v1/shops?select=id&limit=1` returned `404` (`PGRST205: Could not find the table 'public.shops' in the schema cache`).
- `GET /storage/v1/bucket` returned `200 []` (zero Storage buckets existed).
- No Supabase CLI login (`~/.supabase`) or PostgreSQL connection string (`psql` / DB password) was present on the machine, so the local migration files in `supabase/migrations/` had **never been executed** against the remote Supabase project.

Additionally, auditing the application code identified three seller-generated flow gaps:
1. `shops` lacked `description`, `logo_url`, `logo_path`, `contact_phone`, `address`, `is_active`, and a 1-shop-per-seller `unique (owner_id)` constraint; `products` lacked `image_path` for deterministic Storage cleanup.
2. `/admin/login` only supported sign-in (no seller registration) and `/admin` showed an error card (`No Seller Shop Assigned`) instead of self-service shop creation.
3. The storefront queried a hardcoded shop slug (`roommart-main`) instead of fetching active seller-created shops (`is_active = true`) and filtering to available products by default.

---

## 2. Existing & Updated Database Schema

### `public.shops`
- `id` (`uuid`, PK, default `gen_random_uuid()`)
- `owner_id` (`uuid`, not null, references `auth.users(id) on delete cascade`, unique index `shops_owner_id_unique_idx` enforcing 1 shop per seller)
- `name` (`text`, not null)
- `slug` (`text`, not null, unique)
- `description` (`text`, nullable) — *added in `0003`*
- `logo_url` (`text`, nullable) — *added in `0003`*
- `logo_path` (`text`, nullable) — *added in `0003`*
- `contact_phone` (`text`, nullable) — *added in `0003`*
- `address` (`text`, nullable) — *added in `0003`*
- `is_active` (`boolean`, not null, default `true`) — *added in `0003`*
- `is_open` (`boolean`, not null, default `false`)
- `announcement` (`text`, nullable)
- `tagline`, `hostel_name`, `location_label`, `opening_hours`, `estimated_delivery_minutes`
- `created_at`, `updated_at` (`timestamptz`)

### `public.products`
- `id` (`uuid`, PK, default `gen_random_uuid()`)
- `shop_id` (`uuid`, not null, references `public.shops(id) on delete cascade`)
- `name` (`text`, not null)
- `description` (`text`, nullable)
- `price` (`numeric(10, 2)`, not null, `check (price >= 0)`)
- `image_url` (`text`, nullable)
- `image_path` (`text`, nullable) — *added in `0003`*
- `category` (`text`, not null)
- `unit_label` (`text`, not null, default `'1 pack'`)
- `stock_quantity` (`integer`, nullable, `check (stock_quantity is null or stock_quantity >= 0)`) — *added in `0002`*
- `is_available` (`boolean`, not null, default `true`)
- `is_popular` (`boolean`, not null, default `false`)
- `created_at`, `updated_at` (`timestamptz`)

### `public.orders` & `public.order_items`
- Preserved from Milestones 2–3 (`create_order_atomic` and `transition_order_status_atomic` RPCs, SHA-256 `tracking_token_hash`, `cash_on_pickup`, 7-state order workflow).

---

## 3. Migrations Created & Status

| Migration File | Purpose | Remote Execution Status |
|---|---|---|
| `supabase/migrations/0001_initial_schema.sql` | Base tables, indexes, triggers, RLS, `product-images` bucket (`storage.objects.name` qualified), Realtime | **Applied & Verified Live** |
| `supabase/migrations/0002_ordering_engine.sql` | `stock_quantity`, `idempotency_key`, 7-state workflow, atomic RPCs (`v_item record;` fix) | **Applied & Verified Live** |
| `supabase/migrations/0003_seller_generated_shops.sql` | Seller shop profile fields, `unique(owner_id)`, `products.image_path`, `shop-logos` bucket, refined RLS, `notify pgrst, 'reload schema'` | **Applied & Verified Live** |

A combined idempotent script [`supabase/apply_all_migrations.sql`](supabase/apply_all_migrations.sql) is also provided for one-shot execution in the Supabase Dashboard SQL Editor.

---

## 4. Storage Bucket Configuration

- **`product-images`** (public read, 2 MB max, `image/jpeg`, `image/png`, `image/webp`):
  - Object path: `<shop_id>/<timestamp>-<uuid>.<ext>`
  - RLS restricts `INSERT`/`UPDATE`/`DELETE` to authenticated owners of `<shop_id>`.
  - Both `image_url` and `image_path` are stored in `public.products`; replacing or deleting a product removes the previous Storage object.
- **`shop-logos`** (public read, 2 MB max, `image/jpeg`, `image/png`, `image/webp`):
  - Object path: `<owner_id>/<timestamp>-<uuid>.<ext>`
  - RLS restricts `INSERT`/`UPDATE`/`DELETE` to `auth.uid()::text = (storage.foldername(name))[1]`.
  - Replacing or removing a logo deletes the previous Storage object cleanly.

---

## 5. Row Level Security (RLS) Policies

- **`public.shops`**:
  - `SELECT` (`anon`, `authenticated`): `is_active = true` (`"Public can view active shops"`).
  - `SELECT` (`authenticated`): `auth.uid() = owner_id` (`"Owners can view own shop"`).
  - `INSERT` / `UPDATE` / `DELETE` (`authenticated`): `auth.uid() = owner_id`.
- **`public.products`**:
  - `SELECT` (`anon`, `authenticated`): `is_available = true` and parent shop has `is_active = true`.
  - `SELECT` (`authenticated`): owner of parent shop can view all own products (including sold out).
  - `INSERT` / `UPDATE` / `DELETE` (`authenticated`): owner of parent `shop_id` only.
- **`public.orders` & `public.order_items`**:
  - No public `SELECT` or `INSERT`; order creation uses server-only `create_order_atomic`, tracking uses SHA-256 hashed tokens, and sellers can read/update only their own shop's orders.

---

## 6. Seller Portal & Storefront Integration

- **Seller Registration & Sign-In** ([`src/app/admin/login/page.tsx`](src/app/admin/login/page.tsx)): Added `Sign In` / `Register Seller` tabs powered by Supabase Auth (`signInWithPassword` / `signUp`).
- **Self-Service Shop Onboarding** ([`src/components/admin/SellerShopOnboarding.tsx`](src/components/admin/SellerShopOnboarding.tsx), [`src/app/admin/(dashboard)/layout.tsx`](src/app/admin/(dashboard)/layout.tsx)): Authenticated sellers without a shop are prompted once to create their shop profile (`POST /api/admin/shop`) and upload an optional logo (`POST /api/admin/shop/logo`). Subsequent logins route directly into the Seller Dashboard.
- **Shop Profile Editing** ([`src/app/admin/(dashboard)/settings/page.tsx`](src/app/admin/(dashboard)/settings/page.tsx)): Sellers can update shop name, description, pickup room/address, contact phone, hours, announcement, `is_active`, and logo.
- **Product Management** ([`src/app/admin/(dashboard)/products/page.tsx`](src/app/admin/(dashboard)/products/page.tsx)): Sellers can add, edit, preview uploaded images before saving, toggle availability, set optional `stock_quantity`, and delete products with confirmation.
- **Customer Storefront** ([`src/lib/data/shops.ts`](src/lib/data/shops.ts), [`src/lib/data/products.ts`](src/lib/data/products.ts), [`src/components/storefront/StorefrontCatalog.tsx`](src/components/storefront/StorefrontCatalog.tsx)): Queries active shops (`is_active = true`) and available products (`is_available = true`) with Realtime updates and an empty state when no sellers have registered yet (no fabricated sample shops or products inserted into DB).

---

## 7. Verification & Persistence Test Results

### Completed Locally
- `npm test` (`node --test tests/*.test.mts`): **7/7 passed** (workflow transitions, payment status resolution, stock orderability, payload validation, cryptographic token hashing, privacy projection, rate limiting).
- `npx next typegen` & `npx tsc --noEmit`: **0 errors**.
- `npm run lint`: **0 errors, 0 warnings**.
- `npm run build`: **Passed** (`20/20` routes compiled cleanly with Next.js 16.5.0).

### Live Supabase Database Checks (Executed Against `qpmxhuwxtzfemngektul.supabase.co`)
- **Schema & Buckets**: `public.shops`, `public.products`, `public.orders`, `public.order_items`, `product-images`, and `shop-logos` verified (`200`).
- **Passed Live Checks**:
  - `shop-logos` seller-only Storage upload under `<owner_id>/...` (`PASSED`)
  - `product-images` seller-only Storage upload under `<shop_id>/...` & deletion cleanup (`PASSED`)
  - Cross-seller `product-images` upload blocked by Storage RLS (`PASSED`)
  - Seller shop creation & unique 1-shop-per-seller constraint `23505` (`PASSED`)
  - Seller product creation with `image_url` + `image_path` & negative price constraint `23514` (`PASSED`)
  - Logout -> fresh login -> shop & product persistence (`PASSED`)
  - Anonymous storefront `SELECT` on active shop & available products (`PASSED`)
  - Cross-seller RLS isolation (`Seller 2` blocked from updating `Seller 1` product) (`PASSED`)
  - Atomic concurrent inventory test (`create_order_atomic` with `stock_quantity = 2`, two simultaneous `qty = 2` orders -> 1 succeeded with server-computed total, 1 blocked without oversell) (`PASSED`)
  - Seller order status transition (`transition_order_status_atomic` restoring stock on `rejected` and locking terminal transitions) (`PASSED`)
  - Closed shop order rejection (`SHOP_CLOSED`) and `anon` zero-access on `public.orders` (`PASSED`)

---

## 8. Remaining Issues / Next Steps

- No blocking database or RLS issues remain.
- Your existing product `TEDHE MEDHE` was created prior to running the updated Storage RLS fix, so it currently has `image_url: null`. Edit `TEDHE MEDHE` on `/admin/products`, upload its image, and click **Save Changes** to attach an image from `product-images`.
