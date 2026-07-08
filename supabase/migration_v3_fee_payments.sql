-- ============================================================
-- KBOT MIGRATION v3 — Fee payments table
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

create table fee_payments (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),

  lead_id        uuid not null references leads(id) on delete cascade,

  payment_year   int not null,
  payment_month  int not null check (payment_month between 1 and 12),

  -- per-month amount (per-subject monthly fee × subjects covered)
  amount_paid    int not null,

  -- payment proof
  screenshot_url text,
  upi_ref        text,
  paid_on        date not null default current_date,

  -- confirmation (only rows with confirmed_at count as paid)
  confirmed_by   uuid references auth.users(id) on delete set null,
  confirmed_at   timestamptz,

  -- claude vision extracted fields
  extracted_sender_name text,
  extracted_phone       text,
  extracted_amount      int,
  extracted_date        text,

  -- one payment record per student per month
  unique (lead_id, payment_year, payment_month)
);

alter table fee_payments enable row level security;

create policy "auth_read_fee_payments"
  on fee_payments for select using (auth.role() = 'authenticated');

create policy "auth_insert_fee_payments"
  on fee_payments for insert with check (auth.role() = 'authenticated');

create policy "auth_update_fee_payments"
  on fee_payments for update using (auth.role() = 'authenticated');

create policy "auth_delete_fee_payments"
  on fee_payments for delete using (auth.role() = 'authenticated');
