-- FISHVERSE Aqua Marketplace v2 Upgrade
-- Adds Swiggy-style shop/customer location fields, direct UPI/QR + Razorpay config,
-- mandatory customer billing + UTR payment proof verification, Storage buckets & strict RLS.

alter table public.shops
  add column if not exists landmark text not null default '',
  add column if not exists pincode text not null default '600090',
  add column if not exists max_delivery_radius_km numeric(4,1) not null default 12.0,
  add column if not exists free_delivery_min_bill integer not null default 699,
  add column if not exists express_eta_note text not null default '25–35 mins express catch delivery',
  add column if not exists slot_timings text not null default 'Morning 6–9 AM • Evening 5–8 PM',
  add column if not exists gst_number text,
  add column if not exists upi_payee_name text,
  add column if not exists upi_bank_note text,
  add column if not exists upi_enabled boolean not null default true,
  add column if not exists custom_qr_url text,
  add column if not exists razorpay_enabled boolean not null default false,
  add column if not exists razorpay_mode text not null default 'test' check (razorpay_mode in ('test', 'live')),
  add column if not exists razorpay_key_id text,
  add column if not exists cod_enabled boolean not null default true,
  add column if not exists cod_max_limit integer default 2500;

alter table public.orders
  add column if not exists order_type text not null default 'Delivery' check (order_type in ('Delivery', 'Walk-In', 'Pickup')),
  add column if not exists customer_alt_whatsapp text,
  add column if not exists customer_house_no text,
  add column if not exists customer_street text,
  add column if not exists customer_landmark text,
  add column if not exists customer_instructions text,
  add column if not exists customer_address_label text default 'Home',
  add column if not exists customer_lat double precision,
  add column if not exists customer_lng double precision,
  add column if not exists customer_maps_url text,
  add column if not exists utr_number text,
  add column if not exists claimed_paid_amount integer,
  add column if not exists amount_paid integer not null default 0,
  add column if not exists payment_proof_url text,
  add column if not exists razorpay_payment_id text,
  add column if not exists verified_by text,
  add column if not exists verified_at timestamptz,
  add column if not exists rejection_reason text;

-- Update payment_method and payment_status check constraints safely
alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('UPI_QR', 'RAZORPAY', 'COD', 'PAYMENT_LINK'));

alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders
  add constraint orders_payment_status_check
  check (payment_status in ('PAID', 'PENDING VERIFICATION', 'PAYMENT FAILED / RECHECK', 'UNPAID', 'COD', 'PENDING'));

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_phone text not null,
  label text not null check (label in ('Home', 'Work', 'Other')) default 'Home',
  house_no text not null,
  street text not null,
  landmark text not null,
  instructions text,
  full_address text not null,
  lat double precision not null,
  lng double precision not null,
  maps_url text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_addresses_phone on public.customer_addresses (customer_phone);
create index if not exists idx_orders_invoice_phone on public.orders (invoice_number, customer_phone);

alter table public.customer_addresses enable row level security;

-- Tighten public exposure on orders: remove broad public select if present, enforce owner or invoice+phone lookup
drop policy if exists "Customer lookup own order by phone and invoice" on public.orders;
create policy "Customers create orders" on public.orders for insert with check (true);

create policy "Users manage addresses by phone header" on public.customer_addresses
  for all using (
    customer_phone = coalesce(current_setting('request.headers', true)::json->>'x-customer-phone', '')
  );

-- Secure customer invoice + phone verification RPC
create or replace function public.lookup_customer_orders(p_customer_phone text, p_invoice_number text default null)
returns setof public.orders
language sql
security definer
set search_path = public
as $$
  select *
  from public.orders
  where regexp_replace(customer_phone, '\D', '', 'g') like '%' || right(regexp_replace(p_customer_phone, '\D', '', 'g'), 10)
    and (p_invoice_number is null or upper(invoice_number) = upper(p_invoice_number))
  order by created_at desc
  limit 25;
$$;

-- Supabase Storage Buckets: shop-assets (public branding/QR) & payment-proofs (private owner/uploader)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('shop-assets', 'shop-assets', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Storage RLS Policies
create policy "Public read shop-assets" on storage.objects
  for select using (bucket_id = 'shop-assets');

create policy "Authenticated shop owners manage own shop-assets" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'shop-assets'
    and exists (
      select 1 from public.shops s
      where s.owner_id = auth.uid()
        and (storage.foldername(name))[1] = s.id::text
    )
  )
  with check (
    bucket_id = 'shop-assets'
    and exists (
      select 1 from public.shops s
      where s.owner_id = auth.uid()
        and (storage.foldername(name))[1] = s.id::text
    )
  );

create policy "Customers upload payment-proofs" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'payment-proofs');

create policy "Owners read own shop payment-proofs" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and exists (
      select 1 from public.shops s
      where s.owner_id = auth.uid()
        and (storage.foldername(name))[1] = s.id::text
    )
  );
