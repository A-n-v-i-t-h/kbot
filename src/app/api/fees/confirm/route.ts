import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'

interface ConfirmBody {
  lead_id: string
  subject: string
  months: Array<{ year: number; month: number }>
  amount_per_month: number
  amounts_override?: number[]
  screenshot_url?: string
  upi_ref?: string
  paid_on: string
  extracted_sender_name?: string | null
  extracted_phone?: string | null
  extracted_amount?: number | null
  extracted_date?: string | null
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body: ConfirmBody = await req.json()
  const { lead_id, subject, months, amount_per_month, amounts_override, screenshot_url, upi_ref, paid_on,
    extracted_sender_name, extracted_phone, extracted_amount, extracted_date } = body

  if (!lead_id || !subject || !months?.length || !amount_per_month || !paid_on) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const serviceClient = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  console.log('[fees/confirm] received:', { lead_id, subject, months, amounts_override })

  const rows = months.map(({ year, month }, i) => ({
    lead_id,
    subject,
    payment_year: year,
    payment_month: month,
    amount_paid: amounts_override?.[i] ?? amount_per_month,
    screenshot_url: screenshot_url ?? null,
    upi_ref: upi_ref ?? null,
    paid_on,
    confirmed_by: user.id,
    confirmed_at: new Date().toISOString(),
    extracted_sender_name: extracted_sender_name ?? null,
    extracted_phone: extracted_phone ?? null,
    extracted_amount: extracted_amount ?? null,
    extracted_date: extracted_date ?? null,
  }))

  const { error, count } = await serviceClient
    .from('fee_payments')
    .upsert(rows, { onConflict: 'lead_id,subject,payment_year,payment_month', count: 'exact' })

  if (error) {
    console.error('[fees/confirm] upsert error:', error.message)
    return NextResponse.json({ error: 'Database error' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, inserted: count ?? rows.length })
}
