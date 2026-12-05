-- ============================================================================
-- ROOMMART — FIX 1: Seller-Generated Shop Data & Persistent Storage Schema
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
-- 5. Refresh PostgREST schema cache
-- ----------------------------------------------------------------------------
notify pgrst, 'reload schema';
