'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Lead, CallNote, LeadStatus, EnrollableSubject } from '@/lib/supabase/types'
import { LEAD_STATUSES, STATUS_COLORS, MONTHLY_FEE } from '@/lib/constants'
import TopBar from '@/components/layout/TopBar'
import Badge from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import CallNoteForm from '@/components/leads/CallNoteForm'
import CallNoteList from '@/components/leads/CallNoteList'
import EnrollmentModal, { SubjectEnrollment } from '@/components/leads/EnrollmentModal'

// Build fee_payment rows for upfront months (handles fractional: 1.5 → 1 full + 1 half)
function buildUpfrontPaymentArgs(
  leadId: string,
  subject: EnrollableSubject,
  monthsPaid: number,
  startYear: number,
  startMonth: number,
  today: string,
) {
  const fullMonths = Math.floor(monthsPaid)
  const hasHalf = monthsPaid % 1 !== 0
  const months: Array<{ year: number; month: number }> = []
  const amounts: number[] = []

  for (let i = 0; i < fullMonths; i++) {
    const d = new Date(startYear, startMonth - 1 + i, 1)
    months.push({ year: d.getFullYear(), month: d.getMonth() + 1 })
    amounts.push(MONTHLY_FEE)
  }
  if (hasHalf) {
    const d = new Date(startYear, startMonth - 1 + fullMonths, 1)
    months.push({ year: d.getFullYear(), month: d.getMonth() + 1 })
    amounts.push(MONTHLY_FEE / 2)
  }

  return {
    lead_id: leadId,
    subject,
    months,
    amount_per_month: MONTHLY_FEE,
    amounts_override: amounts,
    paid_on: today,
  }
}

export default function LeadDetailPage() {
  const { leadId } = useParams<{ leadId: string }>()
  const router = useRouter()
  const [lead, setLead] = useState<Lead | null>(null)
  const [notes, setNotes] = useState<CallNote[]>([])
  const [loading, setLoading] = useState(true)
  const [noteModalOpen, setNoteModalOpen] = useState(false)
  const [enrollmentModalOpen, setEnrollmentModalOpen] = useState(false)
  const [addSubjectModalOpen, setAddSubjectModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [followupDate, setFollowupDate] = useState('')
  const [pendingStatus, setPendingStatus] = useState<LeadStatus | null>(null)
  const [pendingEnrollments, setPendingEnrollments] = useState<SubjectEnrollment[]>([])

  const fetchData = useCallback(async () => {
    const supabase = createClient()
    const [leadRes, notesRes] = await Promise.all([
      supabase.from('leads').select('*').eq('id', leadId).single(),
      supabase.from('call_notes').select('*').eq('lead_id', leadId).order('called_at', { ascending: false }),
    ])
    if (leadRes.data) {
      const data = leadRes.data as Lead
      // Ensure enrolled_subjects is always an array
      if (!data.enrolled_subjects) data.enrolled_subjects = []
      setLead(data)
      setFollowupDate(data.followup_date ?? '')
    }
    setNotes((notesRes.data ?? []) as CallNote[])
    setLoading(false)
  }, [leadId])

  useEffect(() => { fetchData() }, [fetchData])

  function handleStatusChange(newStatus: LeadStatus) {
    if (newStatus === 'Enrolled' && lead?.status !== 'Enrolled') {
      setEnrollmentModalOpen(true)
      // Don't set pendingStatus yet — wait for modal confirmation
      return
    }
    setPendingStatus(newStatus)
  }

  function handleEnrollmentConfirm(enrollments: SubjectEnrollment[]) {
    setPendingEnrollments(enrollments)
    setPendingStatus('Enrolled')
    setEnrollmentModalOpen(false)
  }

  function handleEnrollmentClose() {
    setEnrollmentModalOpen(false)
    // Don't set Enrolled status if user dismissed without confirming
  }

  async function handleAddSubjectConfirm(enrollments: SubjectEnrollment[]) {
    if (!lead) return
    setAddSubjectModalOpen(false)
    setSaving(true)

    const supabase = createClient()
    const now = new Date()
    const today = now.toISOString().split('T')[0]
    const startYear = now.getFullYear()
    const startMonth = now.getMonth() + 1

    const newSubjects = enrollments.map(e => e.subject)
    const updatedSubjects = [...new Set([...lead.enrolled_subjects, ...newSubjects])]

    // Update enrolled_subjects on lead
    await supabase
      .from('leads')
      .update({ enrolled_subjects: updatedSubjects })
      .eq('id', lead.id)

    // Upsert student_subjects rows
    for (const enrollment of enrollments) {
      await supabase.from('student_subjects').upsert({
        lead_id: lead.id,
        subject: enrollment.subject,
        enrolled_at: now.toISOString(),
        months_paid_upfront: enrollment.monthsPaid,
        is_active: true,
      }, { onConflict: 'lead_id,subject' })

      // Create upfront fee payment rows
      const args = buildUpfrontPaymentArgs(lead.id, enrollment.subject, enrollment.monthsPaid, startYear, startMonth, today)
      await fetch('/api/fees/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(args),
      })
    }

    setSaving(false)
    fetchData()
  }

  async function handleSave() {
    if (!lead) return
    setSaving(true)
    const supabase = createClient()

    const updates: Partial<Lead> = {
      followup_date: followupDate || null,
    }

    const isNewEnrollment = pendingStatus === 'Enrolled' && lead.status !== 'Enrolled'

    if (pendingStatus && pendingStatus !== lead.status) {
      updates.status = pendingStatus

      if (isNewEnrollment && pendingEnrollments.length > 0) {
        const now = new Date()
        const today = now.toISOString().split('T')[0]
        const startYear = now.getFullYear()
        const startMonth = now.getMonth() + 1

        updates.enrolled_at = now.toISOString()
        updates.enrolled_subjects = pendingEnrollments.map(e => e.subject)
        // Legacy compat: store single subject or 'Both'
        updates.enrolled_subject = pendingEnrollments.length === 1
          ? pendingEnrollments[0].subject
          : 'Both'

        await supabase.from('leads').update(updates).eq('id', lead.id)

        // Upsert student_subjects + create upfront payments per subject
        for (const enrollment of pendingEnrollments) {
          await supabase.from('student_subjects').upsert({
            lead_id: lead.id,
            subject: enrollment.subject,
            enrolled_at: now.toISOString(),
            months_paid_upfront: enrollment.monthsPaid,
            is_active: true,
          }, { onConflict: 'lead_id,subject' })

          const args = buildUpfrontPaymentArgs(lead.id, enrollment.subject, enrollment.monthsPaid, startYear, startMonth, today)
          await fetch('/api/fees/confirm', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(args),
          })
        }

        setSaving(false)
        router.back()
        return
      }
    }

    await supabase.from('leads').update(updates).eq('id', lead.id)
    setSaving(false)
    router.back()
  }

  if (loading) {
    return (
      <div className="flex flex-col min-h-screen">
        <TopBar title="Lead Details" showBack />
        <div className="flex-1 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    )
  }

  if (!lead) {
    return (
      <div className="flex flex-col min-h-screen">
        <TopBar title="Lead Details" showBack />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-slate-500">Lead not found.</p>
        </div>
      </div>
    )
  }

  const enrolledSubjects = lead.enrolled_subjects ?? []
  const canAddSubject = lead.status === 'Enrolled' && enrolledSubjects.length < 2

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <TopBar title={lead.child_surname ? `${lead.child_name} ${lead.child_surname}` : lead.child_name} showBack />

      <main className="flex-1 overflow-y-auto pb-32">
        {/* Header card */}
        <div className="bg-white border-b border-slate-200 px-4 py-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{lead.child_name}{lead.child_surname ? ` ${lead.child_surname}` : ''}</h2>
              <p className="text-sm text-slate-500">{lead.parent_name}</p>
            </div>
            <Badge status={pendingStatus ?? lead.status} />
          </div>
        </div>

        {/* Status selector */}
        <div className="bg-white border-b border-slate-200 px-4 py-3">
          <p className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wide">Move to</p>
          <div className="flex gap-2 overflow-x-auto py-1 px-1 no-scrollbar">
            {LEAD_STATUSES.map(s => {
              const active = (pendingStatus ?? lead.status) === s
              const colors = STATUS_COLORS[s]
              return (
                <button
                  key={s}
                  onClick={() => handleStatusChange(s)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? `${colors.bg} ${colors.text} ring-2 ring-offset-2 ring-current`
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  {s}
                </button>
              )
            })}
          </div>

          {/* Follow-up date */}
          <div className="mt-3 flex items-center gap-2">
            <label className="text-xs text-slate-500 shrink-0">Follow-up date</label>
            <input
              type="date"
              value={followupDate}
              onChange={e => setFollowupDate(e.target.value)}
              className="flex-1 px-2 py-1 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            {followupDate && (
              <button
                onClick={() => setFollowupDate('')}
                className="text-slate-400 hover:text-slate-600"
                title="Clear"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Lead info */}
        <div className="bg-white border-b border-slate-200 px-4 py-4">
          <p className="text-xs font-medium text-slate-500 mb-3 uppercase tracking-wide">Details</p>
          <dl className="space-y-2">
            {lead.phone && (
              <div className="flex justify-between text-sm">
                <dt className="text-slate-500">Phone</dt>
                <dd><a href={`tel:${lead.phone}`} className="text-violet-600 font-medium">{lead.phone}</a></dd>
              </div>
            )}
            {lead.child_dob && (
              <div className="flex justify-between text-sm">
                <dt className="text-slate-500">Date of Birth</dt>
                <dd className="text-slate-900">{lead.child_dob}</dd>
              </div>
            )}
            {lead.child_grade && (
              <div className="flex justify-between text-sm">
                <dt className="text-slate-500">Grade</dt>
                <dd className="text-slate-900">{lead.child_grade}</dd>
              </div>
            )}
            {lead.subject && (
              <div className="flex justify-between text-sm">
                <dt className="text-slate-500">Subject (enquiry)</dt>
                <dd className="text-slate-900">{lead.subject}</dd>
              </div>
            )}
            {enrolledSubjects.length > 0 && (
              <div className="flex justify-between text-sm">
                <dt className="text-slate-500">Subject (enrolled)</dt>
                <dd className="text-slate-900 font-medium">{enrolledSubjects.join(' + ')}</dd>
              </div>
            )}
            {lead.area && (
              <div className="flex justify-between text-sm">
                <dt className="text-slate-500">Area</dt>
                <dd className="text-slate-900">{lead.area}</dd>
              </div>
            )}
            {lead.source && (
              <div className="flex justify-between text-sm">
                <dt className="text-slate-500">Source</dt>
                <dd className="text-slate-900">{lead.source}</dd>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <dt className="text-slate-500">Enquiry date</dt>
              <dd className="text-slate-900">
                {new Date(lead.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </dd>
            </div>
          </dl>

          {/* Add Subject button — only for enrolled students with < 2 subjects */}
          {canAddSubject && (
            <button
              onClick={() => setAddSubjectModalOpen(true)}
              disabled={saving}
              className="mt-4 w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-violet-300 text-violet-700 text-sm font-semibold hover:bg-violet-50 transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Add Subject
            </button>
          )}
        </div>

        {/* Updates */}
        <div className="bg-white px-4 py-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Updates ({notes.length})
            </p>
            {notes.length > 0 && (
              <button
                onClick={() => setNoteModalOpen(true)}
                className="flex items-center gap-1.5 text-xs font-semibold text-violet-600 hover:text-violet-800"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                Update
              </button>
            )}
          </div>

          {notes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-3">
              <p className="text-sm text-slate-400">No updates yet</p>
              <button
                onClick={() => setNoteModalOpen(true)}
                className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 active:scale-95 transition-all"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                Update
              </button>
            </div>
          ) : (
            <CallNoteList notes={notes} onRefresh={fetchData} />
          )}
        </div>
      </main>

      {/* Save button */}
      <div className="fixed bottom-0 left-0 right-0 flex justify-center pb-6 pt-3 bg-white border-t border-slate-200">
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-1/2 py-2 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 active:scale-[0.98] transition-all disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>

      {/* Update Modal */}
      <Modal open={noteModalOpen} onClose={() => setNoteModalOpen(false)} title="Add Update">
        <CallNoteForm
          leadId={lead.id}
          onSaved={() => { setNoteModalOpen(false); fetchData() }}
        />
      </Modal>

      {/* Enrollment Modal (new enrollment) */}
      <EnrollmentModal
        open={enrollmentModalOpen}
        onClose={handleEnrollmentClose}
        onConfirm={handleEnrollmentConfirm}
        defaultSubject={lead.subject}
      />

      {/* Add Subject Modal (mid-cycle second subject) */}
      <EnrollmentModal
        open={addSubjectModalOpen}
        onClose={() => setAddSubjectModalOpen(false)}
        onConfirm={handleAddSubjectConfirm}
        lockedSubjects={enrolledSubjects as EnrollableSubject[]}
      />
    </div>
  )
}
