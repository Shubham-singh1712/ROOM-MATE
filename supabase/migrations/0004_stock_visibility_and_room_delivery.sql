-- ============================================================================
-- ROOMMART — Product Stock Visibility & Room Delivery Policy Migration
-- 1. Enforces non-negative stock & auto-marks products sold out at 0 quantity.
-- 2. Allows public storefront visibility for active shop products (showing "Sold Out" at 0).
-- 3. Adds `delivery_method` and `hostel_block` to `public.orders`, makes `room_number`
--    nullable for Self Pickup orders, and preserves all existing order records.
-- 4. Enforces subtotal > 80 INR server-side inside `create_order_atomic`.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Product stock invariants (never negative; auto sold-out at 0)
-- ----------------------------------------------------------------------------
create or replace function public.sync_product_stock_availability()
returns trigger
language plpgsql
as $$
begin
  if new.stock_quantity is not null then
    if new.stock_quantity < 0 then
      raise exception 'VALIDATION_ERROR: Stock quantity cannot be negative.';
    end if;

    if new.stock_quantity = 0 then
      new.is_available := false;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_product_stock_availability on public.products;
create trigger trg_sync_product_stock_availability
  before insert or update on public.products
  for each row execute function public.sync_product_stock_availability();

-- Normalize any pre-existing zero-stock products
update public.products
set is_available = false
where stock_quantity = 0
  and is_available = true;

-- Allow storefront visitors to view all products of active shops (so 0-stock displays "Sold Out")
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

-- ----------------------------------------------------------------------------
-- 2. Extend public.orders for delivery_method & optional Self Pickup room_number
-- Existing rows are preserved and default cleanly to `self_pickup`.
-- ----------------------------------------------------------------------------
alter table public.orders
  alter column room_number drop not null;

alter table public.orders
  add column if not exists hostel_block text,
  add column if not exists delivery_method text not null default 'self_pickup';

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
      and pg_get_constraintdef(c.oid) ilike '%delivery_method%'
  loop
    execute format('alter table public.orders drop constraint %I', v_constraint_name);
  end loop;
end;
$$;

alter table public.orders
  add constraint orders_delivery_method_check
  check (delivery_method in ('self_pickup', 'room_delivery'));

-- ----------------------------------------------------------------------------
-- 3. Replace Atomic Order Creation RPC with Server-Side Room Delivery Validation
-- Room delivery is allowed ONLY when server-calculated merchandise subtotal > 80.
-- ----------------------------------------------------------------------------
drop function if exists public.create_order_atomic(uuid, text, text, text, text, text, text, jsonb);
drop function if exists public.create_order_atomic(uuid, text, text, text, text, text, text, text, text, jsonb);

create or replace function public.create_order_atomic(
  p_shop_id uuid,
  p_order_number text,
  p_tracking_token_hash text,
  p_customer_name text,
  p_delivery_method text,
  p_hostel_block text,
  p_room_number text,
  p_contact_number text,
  p_idempotency_key text,
  p_items jsonb
)
returns table (
  order_id uuid,
  order_number text,
  total_amount numeric,
  delivery_method text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop record;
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
  v_delivery_method text;
  v_hostel_block text;
  v_room_number text;
begin
  v_delivery_method := coalesce(nullif(trim(coalesce(p_delivery_method, '')), ''), 'self_pickup');
  v_hostel_block := nullif(trim(coalesce(p_hostel_block, '')), '');
  v_room_number := nullif(trim(coalesce(p_room_number, '')), '');

  if v_delivery_method not in ('self_pickup', 'room_delivery') then
    raise exception 'VALIDATION_ERROR: Invalid delivery method.';
  end if;

  if p_customer_name is null or length(trim(p_customer_name)) = 0 then
    raise exception 'VALIDATION_ERROR: Customer name is required.';
  end if;

  if v_delivery_method = 'room_delivery' then
    if v_hostel_block is null then
      raise exception 'VALIDATION_ERROR: Hostel / block is required for room delivery.';
    end if;
    if v_room_number is null then
      raise exception 'VALIDATION_ERROR: Room number is required for room delivery.';
    end if;
  else
    -- Self pickup does not require delivery destination details
    v_hostel_block := null;
    v_room_number := null;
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

  -- Lock shop row in share mode to verify active & open status atomically
  select s.is_open, s.is_active
  into v_shop
  from public.shops s
  where s.id = p_shop_id
  for share;

  if not found or not v_shop.is_active then
    raise exception 'SHOP_NOT_FOUND: Store not found.';
  end if;

  if not v_shop.is_open then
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
      set
        stock_quantity = stock_quantity - v_qty,
        is_available = case
          when stock_quantity - v_qty <= 0 then false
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

  -- Enforce Room Delivery subtotal threshold strictly (> 80 INR)
  if v_delivery_method = 'room_delivery' and v_total <= 80 then
    raise exception 'DELIVERY_NOT_ELIGIBLE: Room delivery is available only for orders above Rs 80 (server subtotal: Rs %). Please select Self Pickup.', v_total;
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
  select v_order_id, p_order_number, v_total, v_delivery_method, v_created_at;
end;
$$;

revoke all on function public.create_order_atomic(uuid, text, text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_order_atomic(uuid, text, text, text, text, text, text, text, text, jsonb) to service_role;

-- ----------------------------------------------------------------------------
-- 4. Update stock restoration on rejection/cancellation so availability returns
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

  -- Restore tracked stock and re-enable availability if stock rises above zero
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
        stock_quantity = stock_quantity + v_oi.quantity,
        is_available = case
          when stock_quantity + v_oi.quantity > 0 then true
          else is_available
        end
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
-- 5. Refresh PostgREST schema cache
-- ----------------------------------------------------------------------------
notify pgrst, 'reload schema';
