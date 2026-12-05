-- ============================================================================
-- ROOMMART — Milestone 5: Self-Pickup Room Number & Manual Room Delivery
-- Non-destructive migration preserving 0001–0004 and existing order records.
-- 1. Stores customer room_number on self_pickup orders.
-- 2. Prevents online room_delivery submissions in create_order_atomic since
--    room delivery (> ₹80) is arranged directly with the seller via phone/WhatsApp.
-- ============================================================================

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

notify pgrst, 'reload schema';
