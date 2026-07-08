# Kbot — Education Centre CRM

A mobile-optimized CRM for managing enquiries, enrollments, and monthly fee
collection at a small education centre (tutoring franchise, learning centre,
coaching class). Built as a working reference you can fork and adapt.

It assumes a centre that:

- receives enquiries through a **Google Form**
- teaches a small set of subjects (defaults: **Math** and **English**), each
  enrolled and billed independently at a flat per-subject monthly fee
- collects fees by **UPI** and verifies them from payment screenshots

No student data lives in this repository — all records stay in your own
Supabase project.

## Features

- **Enquiry pipeline** — Google Form → Apps Script webhook → lead inbox.
  Statuses: New Enquiry → Follow-up Pending → Follow-up Done → Enrolled /
  Cold Lead, with call notes and follow-up dates per lead.
- **Per-subject enrollment** — students enroll in one or both subjects,
  optionally paying 1–3 months upfront; subjects can be added or deactivated
  later.
- **Fee tracking** — month-by-month paid/unpaid view per subject. Staff upload
  a UPI payment screenshot; Claude Vision extracts the sender, phone, amount,
  and reference, and auto-matches the student by phone number. A staff member
  confirms before the payment counts.
- **Auto-lapse cron** — a monthly Vercel cron deactivates subjects unpaid for
  three consecutive months and moves fully-inactive students to Cold Lead.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Database + Auth | Supabase (Postgres, email auth, RLS) |
| Styling | Tailwind CSS v4 |
| Hosting + cron | Vercel |
| Email | Resend (reminder emails — planned) |
| Screenshot parsing | Claude API (vision) |

## Setup

1. **Supabase** — create a project, then run `supabase/schema.sql` followed by
   each `migration_v*.sql` in order in the SQL Editor. Create a private
   storage bucket named `payment-screenshots`. Create staff users under
   Authentication.
2. **Environment** — copy `.env.example` to `.env.local` and fill in every
   value. `NEXT_PUBLIC_MONTHLY_FEE` is your centre's per-subject monthly fee.
3. **Run locally** — `npm install && npm run dev`.
4. **Deploy** — push to Vercel with the same env vars. `vercel.json` schedules
   the fee-check cron for the 1st of each month.
5. **Google Form bridge** — open your enquiry form's Script Editor, paste
   `scripts/google-apps-script.js`, set `WEBHOOK_URL` and `WEBHOOK_SECRET`,
   adjust `FIELD_MAP` to your form's question titles, and add an
   on-form-submit trigger.

## Adapting to your centre

- **Subjects** — edit `ENROLLABLE_SUBJECTS` in `src/lib/constants.ts`.
- **Fee** — set `NEXT_PUBLIC_MONTHLY_FEE`; all amounts derive from it.
- **Statuses / labels** — `src/lib/constants.ts` holds the pipeline
  definitions and colors.
- **Form fields** — `FIELD_MAP` in the Apps Script and the columns in
  `supabase/migration_v2_form_fields.sql`.

## Privacy

This is a CRM: the deployed app holds real names and phone numbers. Keep the
Supabase project private, keep RLS enabled (the schema files set it up), and
never commit `.env.local`, database dumps, or exports — the `.gitignore`
already excludes the common formats.
