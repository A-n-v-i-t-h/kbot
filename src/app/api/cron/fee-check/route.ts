import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  const auth = req.headers.get('authorization')
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const now = new Date()

  // The 3 months to check (current + 2 prior)
  const checkMonths = [-2, -1, 0].map(offset => {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1)
    return { year: d.getFullYear(), month: d.getMonth() + 1 }
  })

  // Fetch enrolled leads with their enrolled_subjects and student_subjects
  const { data: enrolledLeads, error: leadsError } = await supabase
    .from('leads')
    .select('id, enrolled_subjects')
    .eq('status', 'Enrolled')

  if (leadsError || !enrolledLeads?.length) {
    return NextResponse.json({ deactivated: [], moved: [] })
  }

  const leadIds = enrolledLeads.map(l => l.id)

  // Fetch student_subjects to know enrolled_at per (lead, subject)
  const { data: studentSubjects } = await supabase
    .from('student_subjects')
    .select('lead_id, subject, enrolled_at, is_active')
    .in('lead_id', leadIds)
    .eq('is_active', true)

  // Fetch confirmed payments in the 3-month window
  const { data: payments } = await supabase
    .from('fee_payments')
    .select('lead_id, subject, payment_year, payment_month')
    .in('lead_id', leadIds)
    .not('confirmed_at', 'is', null)
    .or(checkMonths.map(m => `and(payment_year.eq.${m.year},payment_month.eq.${m.month})`).join(','))

  // Find (lead_id, subject) pairs that should be deactivated:
  // - all 3 months unpaid for that subject
  // - subject was enrolled at least 30 days ago (avoid penalising new additions)
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const subjectsToDeactivate: Array<{ lead_id: string; subject: string }> = []

  for (const lead of enrolledLeads) {
    const subjects: string[] = lead.enrolled_subjects ?? []
    for (const subject of subjects) {
      const subjectRow = studentSubjects?.find(
        s => s.lead_id === lead.id && s.subject === subject
      )
      if (!subjectRow) continue

      // Skip if enrolled less than 30 days ago
      if (new Date(subjectRow.enrolled_at) > thirtyDaysAgo) continue

      // Months relevant for this subject (only months after enrollment)
      const relevantMonths = checkMonths.filter(m => {
        const monthStart = new Date(m.year, m.month - 1, 1)
        const enrolledStart = new Date(
          new Date(subjectRow.enrolled_at).getFullYear(),
          new Date(subjectRow.enrolled_at).getMonth(),
          1
        )
        return monthStart >= enrolledStart
      })

      // Must have at least 1 relevant month to evaluate
      if (relevantMonths.length === 0) continue

      const allUnpaid = relevantMonths.every(({ year, month }) =>
        !payments?.some(p =>
          p.lead_id === lead.id &&
          p.subject === subject &&
          p.payment_year === year &&
          p.payment_month === month
        )
      )

      if (allUnpaid) {
        subjectsToDeactivate.push({ lead_id: lead.id, subject })
      }
    }
  }

  // Deactivate subjects
  for (const { lead_id, subject } of subjectsToDeactivate) {
    await supabase
      .from('student_subjects')
      .update({ is_active: false })
      .eq('lead_id', lead_id)
      .eq('subject', subject)
  }

  // For each affected lead, check if ALL subjects are now inactive → Cold Lead
  const affectedLeadIds = [...new Set(subjectsToDeactivate.map(x => x.lead_id))]
  const coldCandidates: string[] = []

  for (const lead_id of affectedLeadIds) {
    const { data: allRows } = await supabase
      .from('student_subjects')
      .select('is_active')
      .eq('lead_id', lead_id)

    const allInactive = allRows?.every(r => !r.is_active) ?? true
    if (allInactive) {
      coldCandidates.push(lead_id)
    } else {
      // Update enrolled_subjects to only active ones
      const { data: activeRows } = await supabase
        .from('student_subjects')
        .select('subject')
        .eq('lead_id', lead_id)
        .eq('is_active', true)
      await supabase
        .from('leads')
        .update({ enrolled_subjects: (activeRows ?? []).map(r => r.subject) })
        .eq('id', lead_id)
    }
  }

  if (coldCandidates.length) {
    await supabase
      .from('leads')
      .update({ status: 'Cold Lead' })
      .in('id', coldCandidates)
  }

  return NextResponse.json({
    deactivated: subjectsToDeactivate,
    moved: coldCandidates,
  })
}
