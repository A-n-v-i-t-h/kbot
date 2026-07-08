-- ============================================================
-- KBOT SCHEMA
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------
-- LEAD STATUS ENUM
-- ----------------------------------------------------------
create type lead_status as enum (
  'New Enquiry',
  'Follow-up Pending',
  'Follow-up Done',
  'Cold Lead',
  'Enrolled'
);

-- ----------------------------------------------------------
-- LEADS
-- ----------------------------------------------------------
create table leads (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- from Google Form
  parent_name   text not null,
  child_name    text not null,
  child_age     int,
  phone         text,
  email         text,
  subject       text,          -- e.g. 'Maths', 'English', 'Both'
  source        text not null default 'Google Form',

  -- lifecycle
  status        lead_status not null default 'New Enquiry',
  followup_date date,
  enrolled_at   timestamptz
);

-- auto-update updated_at
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger leads_updated_at
before update on leads
for each row execute function update_updated_at();

-- ----------------------------------------------------------
-- CALL NOTES
-- ----------------------------------------------------------
create table call_notes (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  lead_id     uuid not null references leads(id) on delete cascade,
  author_id   uuid references auth.users(id) on delete set null,
  note        text not null,
  called_at   timestamptz not null default now()
);

-- ----------------------------------------------------------
-- ROW LEVEL SECURITY
-- ----------------------------------------------------------
alter table leads      enable row level security;
alter table call_notes enable row level security;

-- Authenticated employees can do everything
create policy "auth_read_leads"   on leads for select using (auth.role() = 'authenticated');
create policy "auth_insert_leads" on leads for insert with check (auth.role() = 'authenticated');
create policy "auth_update_leads" on leads for update using (auth.role() = 'authenticated');

create policy "auth_read_notes"   on call_notes for select using (auth.role() = 'authenticated');
create policy "auth_insert_notes" on call_notes for insert with check (auth.role() = 'authenticated');
create policy "auth_update_notes" on call_notes for update using (auth.role() = 'authenticated');
create policy "auth_delete_notes" on call_notes for delete using (auth.role() = 'authenticated');

-- Webhook uses service_role key → bypasses RLS automatically
