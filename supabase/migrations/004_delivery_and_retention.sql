-- FISHVERSE Aqua Marketplace v4 — Hyperlocal Delivery Dispatch Engine, Cold-Chain Proof,
-- Subscriptions, Freshness Claims, Bulk Leads, and Wholesale Profit Ledger

alter table public.shops
  add column if not exists rush_mode_until timestamptz,
  add column if not exists hourly_slot_cap integer not null default 12;

alter table public.orders
  add column if not exists delivery_tip integer not null default 0,
  add column if not exists subscription_frequency text,
  add column if not exists subscription_paused boolean not null default false,
  add column if not exists referral_discount integer not null default 0,
  add column if not exists wallet_used integer not null default 0,
  add column if not exists parcel_checklist jsonb,
  add column if not exists sealed_parcel_photo_url text,
  add column if not exists freshness_rating integer,
  add column if not exists cutting_rating integer,
  add column if not exists speed_rating integer;

create table if not exists public.delivery_settings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid unique not null references public.shops(id) on delete cascade,
  band1_max_km numeric(4,1) not null default 2.0,
  band1_provider text not null default 'OWN_RIDER',
  band2_max_km numeric(4,1) not null default 8.0,
  band2_waterfall text[] not null default '{"RAPIDO_PARCEL","PORTER_2W","SHIPROCKET_QUICK"}',
  band2_fallback_seconds integer not null default 90,
  band3_max_km numeric(4,1) not null default 15.0,
  band3_mode text not null default 'SCHEDULED_BATCH',
  provider_mode text not null default 'MANUAL_SMART' check (provider_mode in ('LIVE_API', 'MANUAL_SMART')),
  fee_mode text not null default 'SHOP_RATE' check (fee_mode in ('LIVE_QUOTE', 'SHOP_RATE', 'FREE_DELIVERY')),
  disable_cod_for_3pl boolean not null default true,
  auto_book_trigger text not null default 'MANUAL' check (auto_book_trigger in ('MANUAL', 'ON_ACCEPT', 'ON_PACKED')),
  prepaid_wallet_balance integer not null default 1500,
  updated_at timestamptz not null default now()
);

create table if not exists public.delivery_bookings (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  provider text not null check (provider in ('OWN_RIDER', 'RAPIDO_PARCEL', 'PORTER_2W', 'SHIPROCKET_QUICK')),
  booking_status text not null check (
    booking_status in (
      'PENDING',
      'SEARCHING_RIDER',
      'RIDER_ASSIGNED',
      'PICKED_UP',
      'IN_TRANSIT',
      'DELIVERED',
      'CANCELLED',
      'FAILED_NO_RIDER'
    )
  ) default 'PENDING',
  quoted_fare integer not null default 0,
  final_fare integer not null default 0,
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  pickup_address text not null,
  drop_lat double precision not null,
  drop_lng double precision not null,
  drop_address text not null,
  rider_name text,
  rider_phone text,
  vehicle_number text,
  pickup_otp text not null,
  drop_otp text not null,
  external_booking_id text,
  live_tracking_url text,
  sealed_parcel_photo_url text,
  cancellation_reason text,
  booked_at timestamptz not null default now(),
  picked_up_at timestamptz,
  delivered_at timestamptz
);

create table if not exists public.delivery_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.delivery_bookings(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  provider text not null,
  event_type text not null,
  booking_status text not null,
  notes text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.wholesale_profit_batches (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  batch_date date not null default current_date,
  fish_name text not null,
  bought_kg numeric(6,2) not null,
  wholesale_cost_per_kg integer not null,
  ice_packaging_cost integer not null default 0,
  wastage_kg numeric(5,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.freshness_claims (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  invoice_number text not null,
  customer_name text not null,
  customer_phone text not null,
  issue_type text not null,
  notes text not null,
  photo_url text,
  status text not null default 'OPEN' check (status in ('OPEN', 'REPLACED', 'WALLET_CREDITED', 'CLOSED')),
  credit_amount integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.bulk_inquiries (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  business_name text not null,
  contact_name text not null,
  contact_phone text not null,
  estimated_kg numeric(6,1) not null,
  fish_requirements text not null,
  event_date text,
  quoted_total integer,
  status text not null default 'NEW' check (status in ('NEW', 'QUOTED', 'CONVERTED')),
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  product_id uuid not null,
  product_name text not null,
  cut_style text not null,
  weight_grams integer not null,
  frequency text not null check (frequency in ('Every Sunday', 'Twice a Week', 'Weekly')),
  discount_percent integer not null default 5,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'PAUSED')),
  next_delivery_date text not null,
  created_at timestamptz not null default now()
);

-- Storage bucket for mandatory leak-proof parcel photos & freshness claim photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('parcel-proofs', 'parcel-proofs', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('quality-claims', 'quality-claims', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

alter table public.delivery_settings enable row level security;
alter table public.delivery_bookings enable row level security;
alter table public.delivery_events enable row level security;
alter table public.wholesale_profit_batches enable row level security;
alter table public.freshness_claims enable row level security;
alter table public.bulk_inquiries enable row level security;
alter table public.subscriptions enable row level security;

create policy "Owners manage delivery settings" on public.delivery_settings
  for all to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));

create policy "Owners manage delivery bookings" on public.delivery_bookings
  for all to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));

create policy "Owners view delivery events" on public.delivery_events
  for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));

create policy "Owners manage wholesale profit" on public.wholesale_profit_batches
  for all to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));

create policy "Customers submit claims; owners manage" on public.freshness_claims
  for all using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()))
  with check (true);

create policy "Customers submit bulk leads; owners manage" on public.bulk_inquiries
  for all using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()))
  with check (true);

create policy "Owners view shop subscriptions" on public.subscriptions
  for all using (exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()))
  with check (true);
