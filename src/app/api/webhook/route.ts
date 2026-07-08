import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  // Verify shared secret
  const secret = req.headers.get('x-webhook-secret')
  if (!secret || secret !== process.env.WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: Record<string, string>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { parent_name, child_name, child_surname, child_dob, child_grade, phone, subject, area, source } = body

  if (!parent_name || !child_name) {
    return NextResponse.json({ error: 'parent_name and child_name are required' }, { status: 400 })
  }

  // Use service-role key so this bypasses RLS (no user session here)
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { error } = await supabase.from('leads').insert({
    parent_name:    parent_name.trim(),
    child_name:     child_name.trim(),
    child_surname:  child_surname?.trim() ?? null,
    child_dob:      child_dob?.trim() ?? null,
    child_grade:    child_grade?.trim() ?? null,
    phone:          phone?.trim() ?? null,
    subject:        subject?.trim() ?? null,
    area:           area?.trim() ?? null,
    source:         source?.trim() ?? 'Google Form',
    status: 'New Enquiry',
  })

  if (error) {
    console.error('[webhook] insert error:', error.message)
    return NextResponse.json({ error: 'Database error' }, { status: 500 })
  }

  return NextResponse.json({ ok: true }, { status: 200 })
}
