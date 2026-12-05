-- ============================================================================
-- ROOMMART â€” Milestone 2 Initial Database Migration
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
  opening_hours text not null default '9:00 PM â€“ 3:00 AM',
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
-- ============================================================================
-- ROOMMART â€” Milestone 3: Ecommerce Ordering Engine Migration
-- Adds optional tracked inventory (`stock_quantity`), idempotency keys,
-- 7-state order workflow (`pending -> accepted -> preparing -> ready -> completed`,
-- plus `rejected` & `cancelled`), atomic order creation RPC, and atomic status
-- transition RPC with stock restoration on rejection/cancellation.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Optional tracked stock quantity on products
-- NULL = inventory not tracked (uses is_available only)
-- >= 0 = tracked stock enforced atomically at order creation
-- ----------------------------------------------------------------------------
alter table public.products
  add column if not exists stock_quantity integer
  check (stock_quantity is null or stock_quantity >= 0);

-- ----------------------------------------------------------------------------
-- 2. Order idempotency & updated 7-status workflow
-- ----------------------------------------------------------------------------
alter table public.orders
  add column if not exists idempotency_key text;

create unique index if not exists orders_shop_idempotency_idx
  on public.orders (shop_id, idempotency_key)
  where idempotency_key is not null;

-- Migrate any legacy Milestone 2 status values before updating CHECK constraint
update public.orders
set status = case
  when status = 'out_for_delivery' then 'ready'
  when status = 'delivered' then 'completed'
  else status
end
where status in ('out_for_delivery', 'delivered');

do $$
declare
  v_constraint_name text;
begin
  for v_constraint_name in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'orders'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%status%'
      and pg_get_constraintdef(c.oid) not ilike '%payment_status%'
  loop
    execute format('alter table public.orders drop constraint %I', v_constraint_name);
  end loop;
end;
$$;

alter table public.orders
  add constraint orders_status_check
  check (
    status in (
      'pending',
      'accepted',
      'preparing',
      'ready',
      'completed',
      'rejected',
      'cancelled'
    )
  );

-- ----------------------------------------------------------------------------
-- 3. Atomic Order Creation RPC (Transaction-safe, FOR UPDATE inventory locks)
-- Called exclusively from server-side Route Handler via service_role.
-- ----------------------------------------------------------------------------
create or replace function public.create_order_atomic(
  p_shop_id uuid,
  p_order_number text,
  p_tracking_token_hash text,
  p_customer_name text,
  p_room_number text,
  p_contact_number text,
  p_idempotency_key text,
  p_items jsonb
)
returns table (
  order_id uuid,
  order_number text,
  total_amount numeric,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_open boolean;
  v_existing_id uuid;
  v_item record;
  v_pid uuid;
  v_qty integer;
  v_prod record;
  v_total numeric(10, 2) := 0;
  v_subtotal numeric(10, 2);
  v_order_id uuid;
  v_created_at timestamptz;
  v_normalized_items jsonb := '[]'::jsonb;
begin
  if p_customer_name is null or length(trim(p_customer_name)) = 0 then
    raise exception 'VALIDATION_ERROR: Customer name is required.';
  end if;

  if p_room_number is null or length(trim(p_room_number)) = 0 then
    raise exception 'VALIDATION_ERROR: Room number is required.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'VALIDATION_ERROR: Cart cannot be empty.';
  end if;

  -- Duplicate submission protection via idempotency key
  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select o.id into v_existing_id
    from public.orders o
    where o.shop_id = p_shop_id
      and o.idempotency_key = trim(p_idempotency_key);

    if found then
      raise exception 'DUPLICATE_ORDER: This order was already submitted.';
    end if;
  end if;

  -- Lock shop row in share mode to verify open status atomically
  select s.is_open into v_shop_open
  from public.shops s
  where s.id = p_shop_id
  for share;

  if not found then
    raise exception 'SHOP_NOT_FOUND: Store not found.';
  end if;

  if not v_shop_open then
    raise exception 'SHOP_CLOSED: Store is currently closed and not accepting orders.';
  end if;

  -- Lock requested product rows in deterministic UUID order to prevent deadlocks
  for v_item in
    select
      (elem->>'product_id')::uuid as product_id,
      sum((elem->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as elem
    group by (elem->>'product_id')::uuid
    order by (elem->>'product_id')::uuid
  loop
    v_pid := v_item.product_id;
    v_qty := v_item.quantity;

    if v_qty is null or v_qty <= 0 or v_qty > 50 then
      raise exception 'VALIDATION_ERROR: Product quantity must be between 1 and 50.';
    end if;

    select p.id, p.name, p.price, p.is_available, p.stock_quantity
    into v_prod
    from public.products p
    where p.id = v_pid
      and p.shop_id = p_shop_id
    for update;

    if not found then
      raise exception 'PRODUCT_NOT_FOUND: One or more products do not belong to this store.';
    end if;

    if not v_prod.is_available then
      raise exception 'PRODUCT_UNAVAILABLE: "%" is currently sold out.', v_prod.name;
    end if;

    if v_prod.stock_quantity is not null then
      if v_prod.stock_quantity < v_qty then
        if v_prod.stock_quantity = 0 then
          raise exception 'OUT_OF_STOCK: "%" is currently out of stock.', v_prod.name;
        else
          raise exception 'INSUFFICIENT_STOCK: Only % unit(s) left for "%".', v_prod.stock_quantity, v_prod.name;
        end if;
      end if;

      update public.products
      set stock_quantity = stock_quantity - v_qty
      where id = v_prod.id;
    end if;

    v_subtotal := round(v_prod.price * v_qty, 2);
    v_total := round(v_total + v_subtotal, 2);

    v_normalized_items := v_normalized_items || jsonb_build_object(
      'product_id', v_prod.id,
      'product_name', v_prod.name,
      'unit_price', round(v_prod.price, 2),
      'quantity', v_qty,
      'subtotal', v_subtotal
    );
  end loop;

  insert into public.orders (
    shop_id,
    order_number,
    tracking_token_hash,
    customer_name,
    room_number,
    contact_number,
    total_amount,
    payment_method,
    payment_status,
    status,
    idempotency_key
  )
  values (
    p_shop_id,
    p_order_number,
    p_tracking_token_hash,
    trim(p_customer_name),
    trim(p_room_number),
    nullif(trim(coalesce(p_contact_number, '')), ''),
    v_total,
    'cash_on_pickup',
    'pending',
    'pending',
    nullif(trim(coalesce(p_idempotency_key, '')), '')
  )
  returning id, orders.created_at into v_order_id, v_created_at;

  insert into public.order_items (
    order_id,
    product_id,
    product_name,
    unit_price,
    quantity,
    subtotal
  )
  select
    v_order_id,
    (entry->>'product_id')::uuid,
    entry->>'product_name',
    (entry->>'unit_price')::numeric(10, 2),
    (entry->>'quantity')::integer,
    (entry->>'subtotal')::numeric(10, 2)
  from jsonb_array_elements(v_normalized_items) as entry;

  return query
  select v_order_id, p_order_number, v_total, v_created_at;
end;
$$;

revoke all on function public.create_order_atomic(uuid, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_order_atomic(uuid, text, text, text, text, text, text, jsonb) to service_role;

-- ----------------------------------------------------------------------------
-- 4. Atomic Seller Order Status Transition RPC
-- Enforces valid workflow transitions under RLS and restores tracked stock
-- if an active order is rejected or cancelled.
-- ----------------------------------------------------------------------------
create or replace function public.transition_order_status_atomic(
  p_order_id uuid,
  p_shop_id uuid,
  p_next_status text,
  p_next_payment_status text default null
)
returns public.orders
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_allowed boolean := false;
  v_final_payment_status text;
  v_oi record;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED: Authentication required.';
  end if;

  if not exists (
    select 1 from public.shops s
    where s.id = p_shop_id and s.owner_id = auth.uid()
  ) then
    raise exception 'FORBIDDEN: You do not own this shop.';
  end if;

  select * into v_order
  from public.orders o
  where o.id = p_order_id
    and o.shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND: Order not found.';
  end if;

  if p_next_status = v_order.status then
    v_allowed := true;
  elsif v_order.status = 'pending' and p_next_status in ('accepted', 'rejected', 'cancelled') then
    v_allowed := true;
  elsif v_order.status = 'accepted' and p_next_status in ('preparing', 'ready', 'cancelled') then
    v_allowed := true;
  elsif v_order.status = 'preparing' and p_next_status in ('ready', 'cancelled') then
    v_allowed := true;
  elsif v_order.status = 'ready' and p_next_status in ('completed', 'cancelled') then
    v_allowed := true;
  end if;

  if not v_allowed then
    raise exception 'INVALID_TRANSITION: Cannot transition order from % to %.', v_order.status, p_next_status;
  end if;

  -- Restore tracked stock if transitioning from an active state to rejected/cancelled
  if v_order.status in ('pending', 'accepted', 'preparing', 'ready')
     and p_next_status in ('rejected', 'cancelled') then
    for v_oi in
      select oi.product_id, oi.quantity
      from public.order_items oi
      where oi.order_id = v_order.id
        and oi.product_id is not null
      order by oi.product_id
    loop
      update public.products
      set stock_quantity = stock_quantity + v_oi.quantity
      where id = v_oi.product_id
        and shop_id = p_shop_id
        and stock_quantity is not null;
    end loop;
  end if;

  v_final_payment_status := coalesce(
    p_next_payment_status,
    case
      when p_next_status = 'completed' then 'paid'
      when p_next_status in ('rejected', 'cancelled') then 'cancelled'
      else v_order.payment_status
    end
  );

  update public.orders
  set
    status = p_next_status,
    payment_status = v_final_payment_status
  where id = v_order.id
    and shop_id = p_shop_id
  returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.transition_order_status_atomic(uuid, uuid, text, text) from public, anon;
grant execute on function public.transition_order_status_atomic(uuid, uuid, text, text) to authenticated, service_role;
-- ============================================================================
-- ROOMMART â€” FIX 1: Seller-Generated Shop Data & Persistent Storage Schema
-- Non-destructive migration adding seller shop profile columns, unique 1-shop
-- per seller constraint, product image_path tracking, shop-logos bucket,
-- updated public/seller RLS policies, and PostgREST schema cache reload.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extend public.shops with seller profile & active status fields
-- ----------------------------------------------------------------------------
alter table public.shops
  add column if not exists description text,
  add column if not exists logo_url text,
  add column if not exists logo_path text,
  add column if not exists contact_phone text,
  add column if not exists address text,
  add column if not exists is_active boolean not null default true;

-- Backfill address from location_label if null
update public.shops
set address = location_label
where address is null and location_label is not null;

-- Enforce one shop per authenticated seller (prevents duplicate shop creation)
create unique index if not exists shops_owner_id_unique_idx
  on public.shops (owner_id);

create index if not exists shops_is_active_idx
  on public.shops (is_active);

-- ----------------------------------------------------------------------------
-- 2. Extend public.products with image_path for deterministic orphan cleanup
-- ----------------------------------------------------------------------------
alter table public.products
  add column if not exists image_path text;

create index if not exists products_shop_available_idx
  on public.products (shop_id, is_available);

-- ----------------------------------------------------------------------------
-- 3. Refine RLS policies for active shops & available storefront products
-- ----------------------------------------------------------------------------
drop policy if exists "Public can view shops" on public.shops;
drop policy if exists "Public can view active shops" on public.shops;
create policy "Public can view active shops"
  on public.shops
  for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Owners can view own shop" on public.shops;
create policy "Owners can view own shop"
  on public.shops
  for select
  to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Public can view products of shops" on public.products;
drop policy if exists "Public can view available products of active shops" on public.products;
create policy "Public can view available products of active shops"
  on public.products
  for select
  to anon, authenticated
  using (
    is_available = true
    and exists (
      select 1 from public.shops s
      where s.id = products.shop_id
        and s.is_active = true
    )
  );

drop policy if exists "Shop owners can view all own products" on public.products;
create policy "Shop owners can view all own products"
  on public.products
  for select
  to authenticated
  using (
    exists (
      select 1 from public.shops s
      where s.id = products.shop_id
        and s.owner_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 4. Dedicated Storage bucket for shop logos (`shop-logos`)
-- Path format enforced: <owner_id>/<filename>
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shop-logos',
  'shop-logos',
  true,
  2097152, -- 2 MB limit
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view shop logos" on storage.objects;
create policy "Public can view shop logos"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'shop-logos');

drop policy if exists "Sellers can upload own shop logo" on storage.objects;
create policy "Sellers can upload own shop logo"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'shop-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Sellers can update own shop logo" on storage.objects;
create policy "Sellers can update own shop logo"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'shop-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'shop-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Sellers can delete own shop logo" on storage.objects;
create policy "Sellers can delete own shop logo"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'shop-logos'
    and (storage.foldername(storage.objects.name))[1] = auth.uid()::text
  );

-- Fix column shadowing (`s.name` vs `storage.objects.name`) on product-images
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
-- 5. Migration 0004: Stock Visibility & Room Delivery (> ₹80)
-- ----------------------------------------------------------------------------
create or replace function public.sync_product_availability_with_stock()
returns trigger
language plpgsql
as $$
begin
  if new.stock_quantity is not null and new.stock_quantity <= 0 then
    new.stock_quantity := 0;
    new.is_available := false;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_products_sync_stock_availability on public.products;
create trigger trg_products_sync_stock_availability
before insert or update on public.products
for each row execute function public.sync_product_availability_with_stock();

update public.products
set is_available = false
where stock_quantity = 0 and is_available = true;

drop policy if exists "Public can view available products of active shops" on public.products;
drop policy if exists "Public can view products of active shops" on public.products;
create policy "Public can view products of active shops"
  on public.products
  for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.shops s
      where s.id = products.shop_id
        and s.is_active = true
    )
  );

alter table public.orders
  add column if not exists delivery_method text not null default 'self_pickup';

alter table public.orders
  add column if not exists hostel_block text;

alter table public.orders
  alter column room_number drop not null;

alter table public.orders
  drop constraint if exists orders_delivery_method_check;

alter table public.orders
  add constraint orders_delivery_method_check
  check (delivery_method in ('self_pickup', 'room_delivery'));

drop function if exists public.create_order_atomic(uuid, text, text, text, text, text, text, jsonb);
drop function if exists public.create_order_atomic(uuid, text, text, text, text, text, text, text, text, jsonb);

create or replace function public.create_order_atomic(
  p_shop_id uuid,
  p_order_number text,
  p_tracking_token_hash text,
  p_customer_name text,
  p_delivery_method text default 'self_pickup',
  p_hostel_block text default null,
  p_room_number text default null,
  p_contact_number text default null,
  p_idempotency_key text default null,
  p_items jsonb default '[]'::jsonb
)
returns table (
  order_id uuid,
  order_number text,
  total_amount numeric,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_open boolean;
  v_shop_active boolean;
  v_existing_id uuid;
  v_delivery_method text := coalesce(nullif(trim(p_delivery_method), ''), 'self_pickup');
  v_hostel_block text := nullif(trim(coalesce(p_hostel_block, '')), '');
  v_room_number text := nullif(trim(coalesce(p_room_number, '')), '');
  v_item record;
  v_pid uuid;
  v_qty integer;
  v_prod record;
  v_total numeric(10, 2) := 0;
  v_subtotal numeric(10, 2);
  v_order_id uuid;
  v_created_at timestamptz;
  v_normalized_items jsonb := '[]'::jsonb;
begin
  if p_customer_name is null or length(trim(p_customer_name)) < 2 then
    raise exception 'VALIDATION_ERROR: Customer name is required.';
  end if;

  if v_delivery_method not in ('self_pickup', 'room_delivery') then
    raise exception 'VALIDATION_ERROR: Invalid delivery method.';
  end if;

  if v_delivery_method = 'room_delivery' then
    if v_hostel_block is null then
      raise exception 'VALIDATION_ERROR: Hostel / block is required for room delivery.';
    end if;
    if v_room_number is null then
      raise exception 'VALIDATION_ERROR: Room number is required for room delivery.';
    end if;
  else
    v_hostel_block := null;
    v_room_number := null;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'VALIDATION_ERROR: Cart cannot be empty.';
  end if;

  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select o.id into v_existing_id
    from public.orders o
    where o.shop_id = p_shop_id
      and o.idempotency_key = trim(p_idempotency_key);

    if found then
      raise exception 'DUPLICATE_ORDER: This order was already submitted.';
    end if;
  end if;

  select s.is_open, s.is_active into v_shop_open, v_shop_active
  from public.shops s
  where s.id = p_shop_id
  for share;

  if not found then
    raise exception 'SHOP_NOT_FOUND: Store not found.';
  end if;

  if not v_shop_active or not v_shop_open then
    raise exception 'SHOP_CLOSED: Store is currently closed and not accepting orders.';
  end if;

  for v_item in
    select
      (elem->>'product_id')::uuid as product_id,
      sum((elem->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as elem
    group by (elem->>'product_id')::uuid
    order by (elem->>'product_id')::uuid
  loop
    v_pid := v_item.product_id;
    v_qty := v_item.quantity;

    if v_qty is null or v_qty <= 0 or v_qty > 50 then
      raise exception 'VALIDATION_ERROR: Product quantity must be between 1 and 50.';
    end if;

    select p.id, p.name, p.price, p.is_available, p.stock_quantity
    into v_prod
    from public.products p
    where p.id = v_pid
      and p.shop_id = p_shop_id
    for update;

    if not found then
      raise exception 'PRODUCT_NOT_FOUND: One or more products do not belong to this store.';
    end if;

    if not v_prod.is_available then
      raise exception 'PRODUCT_UNAVAILABLE: "%" is currently sold out.', v_prod.name;
    end if;

    if v_prod.stock_quantity is not null then
      if v_prod.stock_quantity < v_qty then
        if v_prod.stock_quantity = 0 then
          raise exception 'OUT_OF_STOCK: "%" is currently out of stock.', v_prod.name;
        else
          raise exception 'INSUFFICIENT_STOCK: Only % unit(s) left for "%".', v_prod.stock_quantity, v_prod.name;
        end if;
      end if;

      update public.products
      set
        stock_quantity = stock_quantity - v_qty,
        is_available = case
          when stock_quantity - v_qty = 0 then false
          else is_available
        end
      where id = v_prod.id;
    end if;

    v_subtotal := round(v_prod.price * v_qty, 2);
    v_total := round(v_total + v_subtotal, 2);

    v_normalized_items := v_normalized_items || jsonb_build_object(
      'product_id', v_prod.id,
      'product_name', v_prod.name,
      'unit_price', round(v_prod.price, 2),
      'quantity', v_qty,
      'subtotal', v_subtotal
    );
  end loop;

  if v_delivery_method = 'room_delivery' and v_total <= 80 then
    raise exception 'DELIVERY_INELIGIBLE: Room delivery is only available when order subtotal is above ₹80 (current subtotal: ₹%).', v_total;
  end if;

  insert into public.orders (
    shop_id,
    order_number,
    tracking_token_hash,
    customer_name,
    delivery_method,
    hostel_block,
    room_number,
    contact_number,
    total_amount,
    payment_method,
    payment_status,
    status,
    idempotency_key
  )
  values (
    p_shop_id,
    p_order_number,
    p_tracking_token_hash,
    trim(p_customer_name),
    v_delivery_method,
    v_hostel_block,
    v_room_number,
    nullif(trim(coalesce(p_contact_number, '')), ''),
    v_total,
    'cash_on_pickup',
    'pending',
    'pending',
    nullif(trim(coalesce(p_idempotency_key, '')), '')
  )
  returning id, orders.created_at into v_order_id, v_created_at;

  insert into public.order_items (
    order_id,
    product_id,
    product_name,
    unit_price,
    quantity,
    subtotal
  )
  select
    v_order_id,
    (entry->>'product_id')::uuid,
    entry->>'product_name',
    (entry->>'unit_price')::numeric(10, 2),
    (entry->>'quantity')::integer,
    (entry->>'subtotal')::numeric(10, 2)
  from jsonb_array_elements(v_normalized_items) as entry;

  return query
  select v_order_id, p_order_number, v_total, v_created_at;
end;
$$;

revoke all on function public.create_order_atomic(uuid, text, text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_order_atomic(uuid, text, text, text, text, text, text, text, text, jsonb) to service_role;

create or replace function public.transition_order_status_atomic(
  p_order_id uuid,
  p_shop_id uuid,
  p_next_status text,
  p_next_payment_status text default null
)
returns public.orders
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_allowed boolean := false;
  v_final_payment_status text;
  v_oi record;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED: Authentication required.';
  end if;

  if not exists (
    select 1 from public.shops s
    where s.id = p_shop_id and s.owner_id = auth.uid()
  ) then
    raise exception 'FORBIDDEN: You do not own this shop.';
  end if;

  select * into v_order
  from public.orders o
  where o.id = p_order_id
    and o.shop_id = p_shop_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND: Order not found.';
  end if;

  if p_next_status = v_order.status then
    v_allowed := true;
  elsif v_order.status = 'pending' and p_next_status in ('accepted', 'rejected', 'cancelled') then
    v_allowed := true;
  elsif v_order.status = 'accepted' and p_next_status in ('preparing', 'ready', 'cancelled') then
    v_allowed := true;
  elsif v_order.status = 'preparing' and p_next_status in ('ready', 'cancelled') then
    v_allowed := true;
  elsif v_order.status = 'ready' and p_next_status in ('completed', 'cancelled') then
    v_allowed := true;
  end if;

  if not v_allowed then
    raise exception 'INVALID_TRANSITION: Cannot transition order from % to %.', v_order.status, p_next_status;
  end if;

  if v_order.status in ('pending', 'accepted', 'preparing', 'ready')
     and p_next_status in ('rejected', 'cancelled') then
    for v_oi in
      select oi.product_id, oi.quantity
      from public.order_items oi
      where oi.order_id = v_order.id
        and oi.product_id is not null
      order by oi.product_id
    loop
      update public.products
      set
        is_available = case
          when stock_quantity = 0 and v_oi.quantity > 0 then true
          else is_available
        end,
        stock_quantity = stock_quantity + v_oi.quantity
      where id = v_oi.product_id
        and shop_id = p_shop_id
        and stock_quantity is not null;
    end loop;
  end if;

  v_final_payment_status := coalesce(
    p_next_payment_status,
    case
      when p_next_status = 'completed' then 'paid'
      when p_next_status in ('rejected', 'cancelled') then 'cancelled'
      else v_order.payment_status
    end
  );

  update public.orders
  set
    status = p_next_status,
    payment_status = v_final_payment_status
  where id = v_order.id
    and shop_id = p_shop_id
  returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.transition_order_status_atomic(uuid, uuid, text, text) from public, anon;
grant execute on function public.transition_order_status_atomic(uuid, uuid, text, text) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 6. Migration 0005: Self-Pickup Room Number & Manual Room Delivery
-- ----------------------------------------------------------------------------
create or replace function public.create_order_atomic(
  p_shop_id uuid,
  p_order_number text,
  p_tracking_token_hash text,
  p_customer_name text,
  p_delivery_method text default 'self_pickup',
  p_hostel_block text default null,
  p_room_number text default null,
  p_contact_number text default null,
  p_idempotency_key text default null,
  p_items jsonb default '[]'::jsonb
)
returns table (
  order_id uuid,
  order_number text,
  total_amount numeric,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_open boolean;
  v_shop_active boolean;
  v_existing_id uuid;
  v_delivery_method text := coalesce(nullif(trim(p_delivery_method), ''), 'self_pickup');
  v_hostel_block text := null;
  v_room_number text := nullif(trim(coalesce(p_room_number, '')), '');
  v_item record;
  v_pid uuid;
  v_qty integer;
  v_prod record;
  v_total numeric(10, 2) := 0;
  v_subtotal numeric(10, 2);
  v_order_id uuid;
  v_created_at timestamptz;
  v_normalized_items jsonb := '[]'::jsonb;
begin
  if p_customer_name is null or length(trim(p_customer_name)) < 2 then
    raise exception 'VALIDATION_ERROR: Customer name is required.';
  end if;

  if v_delivery_method = 'room_delivery' then
    raise exception 'DELIVERY_INELIGIBLE: Room delivery requires direct seller confirmation via phone or WhatsApp and cannot be placed as an online order.';
  end if;

  if v_delivery_method <> 'self_pickup' then
    raise exception 'VALIDATION_ERROR: Invalid delivery method.';
  end if;

  if v_room_number is null then
    raise exception 'VALIDATION_ERROR: Hostel room number is required.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'VALIDATION_ERROR: Cart cannot be empty.';
  end if;

  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select o.id into v_existing_id
    from public.orders o
    where o.shop_id = p_shop_id
      and o.idempotency_key = trim(p_idempotency_key);

    if found then
      raise exception 'DUPLICATE_ORDER: This order was already submitted.';
    end if;
  end if;

  select s.is_open, s.is_active into v_shop_open, v_shop_active
  from public.shops s
  where s.id = p_shop_id
  for share;

  if not found then
    raise exception 'SHOP_NOT_FOUND: Store not found.';
  end if;

  if not v_shop_active or not v_shop_open then
    raise exception 'SHOP_CLOSED: Store is currently closed and not accepting orders.';
  end if;

  for v_item in
    select
      (elem->>'product_id')::uuid as product_id,
      sum((elem->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as elem
    group by (elem->>'product_id')::uuid
    order by (elem->>'product_id')::uuid
  loop
    v_pid := v_item.product_id;
    v_qty := v_item.quantity;

    if v_qty is null or v_qty <= 0 or v_qty > 50 then
      raise exception 'VALIDATION_ERROR: Product quantity must be between 1 and 50.';
    end if;

    select p.id, p.name, p.price, p.is_available, p.stock_quantity
    into v_prod
    from public.products p
    where p.id = v_pid
      and p.shop_id = p_shop_id
    for update;

    if not found then
      raise exception 'PRODUCT_NOT_FOUND: One or more products do not belong to this store.';
    end if;

    if not v_prod.is_available then
      raise exception 'PRODUCT_UNAVAILABLE: "%" is currently sold out.', v_prod.name;
    end if;

    if v_prod.stock_quantity is not null then
      if v_prod.stock_quantity < v_qty then
        if v_prod.stock_quantity = 0 then
          raise exception 'OUT_OF_STOCK: "%" is currently out of stock.', v_prod.name;
        else
          raise exception 'INSUFFICIENT_STOCK: Only % unit(s) left for "%".', v_prod.stock_quantity, v_prod.name;
        end if;
      end if;

      update public.products
      set
        stock_quantity = stock_quantity - v_qty,
        is_available = case
          when stock_quantity - v_qty = 0 then false
          else is_available
        end
      where id = v_prod.id;
    end if;

    v_subtotal := round(v_prod.price * v_qty, 2);
    v_total := round(v_total + v_subtotal, 2);

    v_normalized_items := v_normalized_items || jsonb_build_object(
      'product_id', v_prod.id,
      'product_name', v_prod.name,
      'unit_price', round(v_prod.price, 2),
      'quantity', v_qty,
      'subtotal', v_subtotal
    );
  end loop;

  insert into public.orders (
    shop_id,
    order_number,
    tracking_token_hash,
    customer_name,
    delivery_method,
    hostel_block,
    room_number,
    contact_number,
    total_amount,
    payment_method,
    payment_status,
    status,
    idempotency_key
  )
  values (
    p_shop_id,
    p_order_number,
    p_tracking_token_hash,
    trim(p_customer_name),
    'self_pickup',
    v_hostel_block,
    v_room_number,
    nullif(trim(coalesce(p_contact_number, '')), ''),
    v_total,
    'cash_on_pickup',
    'pending',
    'pending',
    nullif(trim(coalesce(p_idempotency_key, '')), '')
  )
  returning id, orders.created_at into v_order_id, v_created_at;

  insert into public.order_items (
    order_id,
    product_id,
    product_name,
    unit_price,
    quantity,
    subtotal
  )
  select
    v_order_id,
    (entry->>'product_id')::uuid,
    entry->>'product_name',
    (entry->>'unit_price')::numeric(10, 2),
    (entry->>'quantity')::integer,
    (entry->>'subtotal')::numeric(10, 2)
  from jsonb_array_elements(v_normalized_items) as entry;

  return query
  select v_order_id, p_order_number, v_total, v_created_at;
end;
$$;

revoke all on function public.create_order_atomic(uuid, text, text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_order_atomic(uuid, text, text, text, text, text, text, text, text, jsonb) to service_role;

-- ----------------------------------------------------------------------------
-- 7. Refresh PostgREST schema cache
-- ----------------------------------------------------------------------------
notify pgrst, 'reload schema';
