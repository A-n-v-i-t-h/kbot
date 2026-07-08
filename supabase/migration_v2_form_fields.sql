-- ============================================================
-- KBOT MIGRATION v2 — Update leads table for real form fields
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- Add new columns
alter table leads
  add column if not exists child_surname text,
  add column if not exists child_dob     text,   -- stored as DD/MM/YYYY string from form
  add column if not exists child_grade   text,
  add column if not exists area          text;

-- Remove columns that no longer apply
alter table leads
  drop column if exists child_age,
  drop column if exists email;

-- source is now form-supplied (not hardcoded), keep the column but drop the default
alter table leads alter column source drop default;
alter table leads alter column source drop not null;
