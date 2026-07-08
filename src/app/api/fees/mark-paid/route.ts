import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { lead_id, payment_year, payment_month, amount_paid } = await req.json()

  if (!lead_id || !payment_year || !payment_month || !amount_paid) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const serviceClient = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { error } = await serviceClient
    .from('fee_payments')
    .upsert({
      lead_id,
      payment_year,
      payment_month,
      amount_paid,
      paid_on: new Date().toISOString().split('T')[0],
      confirmed_by: user.id,
      confirmed_at: new Date().toISOString(),
    }, { onConflict: 'lead_id,payment_year,payment_month' })

  if (error) {
    console.error('[fees/mark-paid] upsert error:', error.message)
    return NextResponse.json({ error: 'Database error' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
