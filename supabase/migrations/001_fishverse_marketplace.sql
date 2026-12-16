-- FISHVERSE Aqua Marketplace — Supabase PostgreSQL + RLS Schema (Ready for Lovable Cloud)

create extension if not exists "pgcrypto";

create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  slug text unique not null,
  name text not null,
  tagline text not null default 'Fresh Catch Delivered Daily',
  specialty text not null default 'Dam Fish • Sea Fish • Hygienic Cut',
  specialist_type text not null check (specialist_type in ('dam', 'sea', 'both')) default 'both',
  cover_image text not null,
  address text not null,
  city text not null,
  lat double precision not null,
  lng double precision not null,
  maps_url text,
  phone text not null,
  whatsapp text not null,
  fssai_number text not null,
  upi_id text not null,
  accent_color text not null default '#FC8019',
  hours text not null default '6:00 AM – 9:30 PM',
  is_open boolean not null default true,
  rating numeric(2,1) not null default 4.7,
  review_count integer not null default 0,
  delivery_base_fee integer not null default 25,
  delivery_per_km_fee integer not null default 8,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  tamil_name text not null,
  water_type text not null check (water_type in ('DAM FISH', 'SEA FISH')),
  category_tags text[] not null default '{}',
  price_per_kg integer not null check (price_per_kg >= 0),
  stock_grams integer not null default 10000,
  in_stock boolean not null default true,
  caught_today boolean not null default true,
  rating numeric(2,1) not null default 4.8,
  rating_count integer not null default 24,
  description text not null,
  cut_options text[] not null default '{"Curry Cut","Fry Slices","Whole Cleaned"}',
  image_url text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  title text not null,
  subtitle text not null,
  coupon_code text not null,
  discount_type text not null check (discount_type in ('percent', 'flat', 'free_delivery')),
  discount_value integer not null default 0,
  max_discount integer,
  min_bill_amount integer not null default 0,
  time_window text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  invoice_number text unique not null,
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  delivery_address text not null,
  distance_km numeric(5,2) not null default 2.5,
  detected_eta_mins integer not null default 30,
  delivery_slot text not null default 'Express Delivery',
  items jsonb not null,
  subtotal integer not null,
  discount_amount integer not null default 0,
  applied_offer_code text,
  delivery_fee integer not null default 0,
  gst_amount integer not null default 0,
  grand_total integer not null,
  payment_method text not null check (payment_method in ('PAYMENT_LINK', 'COD')),
  payment_status text not null check (payment_status in ('PAID', 'COD', 'PENDING')) default 'PENDING',
  payment_link_url text,
  order_status text not null check (order_status in ('Order Received', 'Cleaning & Cutting', 'Out for Delivery', 'Delivered')) default 'Order Received',
  is_walk_in boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  customer_name text not null,
  rating integer not null check (rating between 1 and 5),
  tags text[] not null default '{}',
  comment text not null,
  verified_buyer boolean not null default true,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.shops enable row level security;
alter table public.products enable row level security;
alter table public.offers enable row level security;
alter table public.orders enable row level security;
alter table public.reviews enable row level security;

-- Public storefront read access
create policy "Public read shops" on public.shops for select using (true);
create policy "Public read products" on public.products for select using (true);
create policy "Public read active offers" on public.offers for select using (true);
create policy "Public read reviews" on public.reviews for select using (true);

-- Owner write access restricted to authenticated shop owners
create policy "Owners manage own shops" on public.shops for all using (auth.uid() = owner_id);
create policy "Owners manage own products" on public.products for all using (
  exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid())
);
create policy "Owners manage own offers" on public.offers for all using (
  exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid())
);
create policy "Owners manage own orders" on public.orders for all using (
  exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid())
);
