-- FISHVERSE Aqua Marketplace v3 — End-to-End Razorpay Payments, Links, Webhook & Audit Log
-- Security: NEVER store RAZORPAY_KEY_SECRET or RAZORPAY_WEBHOOK_SECRET in public tables.

alter table public.orders
  add column if not exists expected_amount_paise integer not null default 0,
  add column if not exists paid_amount_paise integer not null default 0,
  add column if not exists razorpay_order_id text,
  add column if not exists razorpay_payment_id text,
  add column if not exists razorpay_payment_link_id text,
  add column if not exists razorpay_short_url text,
  add column if not exists razorpay_signature text,
  add column if not exists utr_number text,
  add column if not exists payment_proof_url text,
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by text;

update public.orders
  set expected_amount_paise = coalesce(expected_amount_paise, 0) + (grand_total * 100)
  where expected_amount_paise = 0 and grand_total > 0;

alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('UPI_QR', 'RAZORPAY', 'RAZORPAY_LINK', 'COD', 'PAYMENT_LINK'));

alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders
  add constraint orders_payment_status_check
  check (
    payment_status in (
      'UNPAID',
      'PENDING_VERIFICATION',
      'PAID',
      'FAILED',
      'PARTIAL',
      'REFUNDED',
      'COD',
      'PENDING VERIFICATION',
      'PAYMENT FAILED / RECHECK',
      'PENDING'
    )
  );

create index if not exists idx_orders_rzp_order_id on public.orders (razorpay_order_id);
create index if not exists idx_orders_rzp_link_id on public.orders (razorpay_payment_link_id);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  event_type text not null,
  payment_method text,
  status text not null,
  expected_amount_paise integer not null default 0,
  received_amount_paise integer not null default 0,
  mismatch_flag boolean not null default false,
  provider_ref text,
  actor text not null default 'system',
  notes text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_payment_events_order on public.payment_events (order_id, created_at desc);
create index if not exists idx_payment_events_shop on public.payment_events (shop_id, created_at desc);

alter table public.payment_events enable row level security;

drop policy if exists "Owners view own shop payment events" on public.payment_events;
create policy "Owners view own shop payment events" on public.payment_events
  for select to authenticated
  using (
    exists (
      select 1 from public.shops s
      where s.id = shop_id and s.owner_id = auth.uid()
    )
  );
