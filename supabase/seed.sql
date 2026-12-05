-- ============================================================================
-- ROOMMART — Optional Initial Seller Shop & Sample Catalog Seed
-- Replace <SELLER_AUTH_USER_UUID> with the UUID of the seller created in
-- Supabase Auth (Authentication -> Users) before running in Supabase SQL Editor.
-- ============================================================================

with inserted_shop as (
  insert into public.shops (
    name,
    slug,
    owner_id,
    is_open,
    announcement,
    tagline,
    hostel_name,
    location_label,
    opening_hours,
    estimated_delivery_minutes
  )
  values (
    'ROOMMART',
    'roommart-main',
    '<SELLER_AUTH_USER_UUID>'::uuid,
    true,
    'Fresh Maggi & chilled Coca-Cola restocked. Cash at pickup in ~10 mins.',
    'Midnight made convenient.',
    'Hostel Block C Night Store',
    'Room C-102 • Ground Wing',
    '9:00 PM – 3:00 AM',
    10
  )
  on conflict (slug) do update
    set name = excluded.name
  returning id
)
insert into public.products (
  shop_id,
  name,
  description,
  price,
  image_url,
  category,
  unit_label,
  is_available,
  is_popular
)
select
  inserted_shop.id,
  v.name,
  v.description,
  v.price,
  v.image_url,
  v.category,
  v.unit_label,
  true,
  v.is_popular
from inserted_shop
cross join (
  values
    ('Maggi', 'Classic 2-minute masala instant noodles — midnight study fuel.', 20, '/images/products/maggi.jpg', 'noodles', '70g single pack', true),
    ('Lays', 'Crispy classic salted potato chips for late-night sessions.', 20, '/images/products/lays.jpg', 'snacks', '50g pack', true),
    ('Oreo', 'Original vanilla creme chocolate sandwich cookies.', 10, '/images/products/oreo.jpg', 'biscuits', '43g pocket pack', false),
    ('Coca-Cola', 'Ice-cold sparkling cola straight from the hostel mini-fridge.', 40, '/images/products/coca-cola.jpg', 'drinks', '750ml chilled bottle', true),
    ('Dairy Milk', 'Smooth and creamy milk chocolate bar.', 20, '/images/products/dairy-milk.jpg', 'chocolates', '23g bar', false),
    ('Biscuits', 'Light, crisp butter-tea glucose biscuits.', 10, '/images/products/biscuits.jpg', 'biscuits', '65g classic pack', false)
) as v(name, description, price, image_url, category, unit_label, is_popular);
