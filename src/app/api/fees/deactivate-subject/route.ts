import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { lead_id, subject } = await req.json()
  if (!lead_id || !subject) {
    return NextResponse.json({ error: 'Missing lead_id or subject' }, { status: 400 })
  }

  const serviceClient = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // 1. Mark this subject inactive
  const { error: deactivateError } = await serviceClient
    .from('student_subjects')
    .update({ is_active: false })
    .eq('lead_id', lead_id)
    .eq('subject', subject)

  if (deactivateError) {
    console.error('[deactivate-subject] update error:', deactivateError.message)
    return NextResponse.json({ error: 'Database error' }, { status: 500 })
  }

  // 2. Check if ALL subjects for this lead are now inactive
  const { data: allSubjects, error: fetchError } = await serviceClient
    .from('student_subjects')
    .select('is_active')
    .eq('lead_id', lead_id)

  if (fetchError) {
    console.error('[deactivate-subject] fetch error:', fetchError.message)
    return NextResponse.json({ error: 'Database error' }, { status: 500 })
  }

  const allInactive = allSubjects?.every(r => !r.is_active) ?? true

  if (allInactive) {
    // 3. Move student to Cold Lead
    await serviceClient
      .from('leads')
      .update({ status: 'Cold Lead' })
      .eq('id', lead_id)

    return NextResponse.json({ result: 'cold_lead' })
  }

  // 4. Student still has an active subject — update enrolled_subjects array on leads
  // Re-fetch with subject names to update enrolled_subjects
  const { data: activeRows } = await serviceClient
    .from('student_subjects')
    .select('subject')
    .eq('lead_id', lead_id)
    .eq('is_active', true)

  const activeSubjectNames = (activeRows ?? []).map(r => r.subject)

  await serviceClient
    .from('leads')
    .update({ enrolled_subjects: activeSubjectNames })
    .eq('id', lead_id)

  return NextResponse.json({ result: 'deactivated' })
}
