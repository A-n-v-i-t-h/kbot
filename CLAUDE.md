# Kbot

Mobile-optimized CRM for education centre enquiry management.

## Stack
- Next.js (App Router) + TypeScript
- Supabase (Postgres + Auth)
- Tailwind CSS v4
- Vercel (hosting + cron jobs)
- Resend (transactional email)

## Required Environment Variables
```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
WEBHOOK_SECRET
RESEND_API_KEY
REMINDER_EMAIL_LIST
CRON_SECRET
ANTHROPIC_API_KEY
NEXT_PUBLIC_MONTHLY_FEE
```
