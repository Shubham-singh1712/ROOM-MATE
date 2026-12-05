-- ============================================================================
-- ROOMMART — Milestone 2 Initial Database Migration
-- Multi-shop ready PostgreSQL schema, RLS policies, and Storage configuration
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Updated-at trigger helper
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------

-- Independent shops (initially 1 seller shop, architected for multi-shop)
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  owner_id uuid not null references auth.users (id) on delete cascade,
  is_open boolean not null default false,
  announcement text,
  tagline text not null default 'Midnight made convenient.',
  hostel_name text not null default 'Hostel Store',
  location_label text not null default 'Campus Hostel',
  opening_hours text not null default '9:00 PM – 3:00 AM',
  estimated_delivery_minutes integer not null default 10 check (estimated_delivery_minutes > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Products scoped to a shop
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null,
  description text,
  price numeric(10, 2) not null check (price >= 0),
  image_url text,
  category text not null,
  unit_label text not null default '1 pack',
  is_available boolean not null default true,
  is_popular boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Customer orders scoped to a shop (guest checkout, token-hashed tracking)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  order_number text not null unique,
  tracking_token_hash text not null unique,
  customer_name text not null,
  room_number text not null,
  contact_number text,
  notes text,
  total_amount numeric(10, 2) not null check (total_amount >= 0),
  payment_method text not null default 'cash_on_pickup'
    check (payment_method in ('cash_on_pickup')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'cancelled')),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'preparing', 'out_for_delivery', 'delivered', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Immutable line-item snapshots for each order
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  subtotal numeric(10, 2) not null check (subtotal >= 0)
);

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------
create index if not exists shops_owner_id_idx
  on public.shops (owner_id);

create index if not exists products_shop_id_idx
  on public.products (shop_id);

create index if not exists products_shop_category_idx
  on public.products (shop_id, category);

create index if not exists orders_shop_id_created_at_idx
  on public.orders (shop_id, created_at desc);

create index if not exists orders_shop_status_idx
  on public.orders (shop_id, status);

create index if not exists order_items_order_id_idx
  on public.order_items (order_id);

-- ----------------------------------------------------------------------------
-- 4. Updated-at Triggers
-- ----------------------------------------------------------------------------
drop trigger if exists set_shops_updated_at on public.shops;
create trigger set_shops_updated_at
  before update on public.shops
  for each row execute function public.set_updated_at();

drop trigger if exists set_products_updated_at on public.products;
create trigger set_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists set_orders_updated_at on public.orders;
create trigger set_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.shops enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- SHOPS policies
drop policy if exists "Public can view shops" on public.shops;
create policy "Public can view shops"
  on public.shops
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Owners can insert own shop" on public.shops;
create policy "Owners can insert own shop"
  on public.shops
  for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can update own shop" on public.shops;
create policy "Owners can update own shop"
  on public.shops
  for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can delete own shop" on public.shops;
create policy "Owners can delete own shop"
  on public.shops
  for delete
  to authenticated
  using (auth.uid() = owner_id);

-- PRODUCTS policies
drop policy if exists "Public can view products of shops" on public.products;
create policy "Public can view products of shops"
  on public.products
  for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.shops s
      where s.id = products.shop_id
    )
  );

drop policy if exists "Shop owners can insert products" on public.products;
create policy "Shop owners can insert products"
  on public.products
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.shops s
      where s.id = products.shop_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists "Shop owners can update products" on public.products;
create policy "Shop owners can update products"
  on public.products
  for update
  to authenticated
  using (
    exists (
      select 1 from public.shops s
      where s.id = products.shop_id
        and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.shops s
      where s.id = products.shop_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists "Shop owners can delete products" on public.products;
create policy "Shop owners can delete products"
  on public.products
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.shops s
      where s.id = products.shop_id
        and s.owner_id = auth.uid()
    )
  );

-- ORDERS policies (NO public SELECT or public client INSERT)
drop policy if exists "Shop owners can view own shop orders" on public.orders;
create policy "Shop owners can view own shop orders"
  on public.orders
  for select
  to authenticated
  using (
    exists (
      select 1 from public.shops s
      where s.id = orders.shop_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists "Shop owners can update own shop orders" on public.orders;
create policy "Shop owners can update own shop orders"
  on public.orders
  for update
  to authenticated
  using (
    exists (
      select 1 from public.shops s
      where s.id = orders.shop_id
        and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.shops s
      where s.id = orders.shop_id
        and s.owner_id = auth.uid()
    )
  );

-- ORDER ITEMS policies (NO public SELECT or public client INSERT)
drop policy if exists "Shop owners can view own shop order items" on public.order_items;
create policy "Shop owners can view own shop order items"
  on public.order_items
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.orders o
      join public.shops s on s.id = o.shop_id
      where o.id = order_items.order_id
        and s.owner_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 6. Storage Bucket & Policies (product-images)
-- Path format enforced: <shop_id>/<filename>
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  2097152, -- 2 MB limit
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "Shop owners can upload product images" on storage.objects;
create policy "Shop owners can upload product images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and exists (
      select 1 from public.shops s
      where s.id::text = (storage.foldername(storage.objects.name))[1]
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists "Shop owners can update product images" on storage.objects;
create policy "Shop owners can update product images"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'product-images'
    and exists (
      select 1 from public.shops s
      where s.id::text = (storage.foldername(storage.objects.name))[1]
        and s.owner_id = auth.uid()
    )
  )
  with check (
    bucket_id = 'product-images'
    and exists (
      select 1 from public.shops s
      where s.id::text = (storage.foldername(storage.objects.name))[1]
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists "Shop owners can delete product images" on storage.objects;
create policy "Shop owners can delete product images"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and exists (
      select 1 from public.shops s
      where s.id::text = (storage.foldername(storage.objects.name))[1]
        and s.owner_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 7. Realtime Publication
-- Enable Postgres Changes for shops, products, and orders (orders protected by RLS)
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shops'
  ) then
    alter publication supabase_realtime add table public.shops;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products'
  ) then
    alter publication supabase_realtime add table public.products;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end;
$$;
