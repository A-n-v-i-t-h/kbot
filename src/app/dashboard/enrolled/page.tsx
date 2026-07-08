'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Lead, FeePayment } from '@/lib/supabase/types'
import TopBar from '@/components/layout/TopBar'
import MonthSelector from '@/components/enrolled/MonthSelector'
import EnrolledStudentCard from '@/components/enrolled/EnrolledStudentCard'
import Modal from '@/components/ui/Modal'
import EnrollmentModal, { SubjectEnrollment } from '@/components/leads/EnrollmentModal'
import { MONTHLY_FEE } from '@/lib/constants'
import { EnrollableSubject } from '@/lib/supabase/types'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

type ActionStep = 'subject' | 'month' | 'manage' | null

export default function EnrolledPage() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)

  const [leads, setLeads] = useState<Lead[]>([])
  const [payments, setPayments] = useState<FeePayment[]>([])
  const [loading, setLoading] = useState(true)
  const [unpaidCounts, setUnpaidCounts] = useState<Record<string, number>>({})

  // Action sheet state
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)
  const [actionStep, setActionStep] = useState<ActionStep>(null)
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null)
  // Month picker: which month the payment covers (defaults to real current month)
  const [paymentYear, setPaymentYear] = useState(now.getFullYear())
  const [paymentMonth, setPaymentMonth] = useState(now.getMonth() + 1)
  const [acting, setActing] = useState(false)
  // All confirmed payments for the selected student (across all months) for accurate paid checks
  const [studentPayments, setStudentPayments] = useState<FeePayment[]>([])
  // Add subject modal (opened from manage step)
  const [addSubjectModalOpen, setAddSubjectModalOpen] = useState(false)

  const fetchData = useCallback(async () => {
    const supabase = createClient()
    const [leadsRes, paymentsRes] = await Promise.all([
      supabase.from('leads').select('*').eq('status', 'Enrolled').order('child_name'),
      supabase
        .from('fee_payments')
        .select('*')
        .eq('payment_year', year)
        .eq('payment_month', month)
        .not('confirmed_at', 'is', null),
    ])
    const fetchedLeads = (leadsRes.data ?? []) as Lead[]
    // Ensure enrolled_subjects is always an array, falling back to legacy enrolled_subject
    fetchedLeads.forEach(l => {
      if (!l.enrolled_subjects || l.enrolled_subjects.length === 0) {
        if (l.enrolled_subject === 'Both') l.enrolled_subjects = ['Math', 'English']
        else if (l.enrolled_subject) l.enrolled_subjects = [l.enrolled_subject]
        else l.enrolled_subjects = []
      }
    })
    setLeads(fetchedLeads)
    setPayments((paymentsRes.data ?? []) as FeePayment[])
    setLoading(false)
  }, [year, month])

  useEffect(() => {
    setLoading(true)
    fetchData()
  }, [fetchData])

  // Calculate consecutive unpaid months per lead (worst case across subjects)
  useEffect(() => {
    if (!leads.length) return
    const currentNow = new Date()
    async function calcUnpaid() {
      const supabase = createClient()
      const checkMonths = [0, 1, 2].map(i => {
        const d = new Date(currentNow.getFullYear(), currentNow.getMonth() - i, 1)
        return { year: d.getFullYear(), month: d.getMonth() + 1 }
      })
      const { data: recentPayments } = await supabase
        .from('fee_payments')
        .select('lead_id, subject, payment_year, payment_month')
        .in('lead_id', leads.map(l => l.id))
        .not('confirmed_at', 'is', null)

      const counts: Record<string, number> = {}
      for (const lead of leads) {
        const subjects = lead.enrolled_subjects ?? []
        if (subjects.length === 0) { counts[lead.id] = 0; continue }

        const subjectCounts = subjects.map(subj => {
          let unpaid = 0
          for (const m of checkMonths) {
            const hasPaid = recentPayments?.some(
              p => p.lead_id === lead.id && p.subject === subj &&
                   p.payment_year === m.year && p.payment_month === m.month
            )
            if (!hasPaid) unpaid++
            else break
          }
          return unpaid
        })
        counts[lead.id] = Math.max(...subjectCounts)
      }
      setUnpaidCounts(counts)
    }
    calcUnpaid()
  }, [leads])

  // Build lookup: "leadId:subject" → FeePayment | null
  const paymentByLeadSubject = Object.fromEntries(
    payments.map(p => [`${p.lead_id}:${p.subject}`, p])
  )

  async function openActionSheet(lead: Lead) {
    setSelectedLead(lead)
    setActing(false)
    // Default payment month to the real current month (not the viewed month)
    setPaymentYear(now.getFullYear())
    setPaymentMonth(now.getMonth() + 1)
    setStudentPayments([])

    // Fetch all confirmed payments for this student (for accurate paid status across months)
    const supabase = createClient()
    const { data } = await supabase
      .from('fee_payments')
      .select('*')
      .eq('lead_id', lead.id)
      .not('confirmed_at', 'is', null)
    setStudentPayments((data ?? []) as FeePayment[])

    const subjects = lead.enrolled_subjects ?? []
    if (subjects.length === 1) {
      setSelectedSubject(subjects[0])
      setActionStep('month')
    } else {
      setSelectedSubject(null)
      setActionStep('subject')
    }
  }

  function closeActionSheet() {
    if (acting) return
    setSelectedLead(null)
    setActionStep(null)
    setSelectedSubject(null)
  }

  async function refreshStudentPayments(leadId: string) {
    const supabase = createClient()
    const { data } = await supabase
      .from('fee_payments')
      .select('*')
      .eq('lead_id', leadId)
      .not('confirmed_at', 'is', null)
    setStudentPayments((data ?? []) as FeePayment[])
  }

  async function handleMarkPaid() {
    if (!selectedLead || !selectedSubject) return
    setActing(true)
    await fetch('/api/fees/confirm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        lead_id: selectedLead.id,
        subject: selectedSubject,
        months: [{ year: paymentYear, month: paymentMonth }],
        amount_per_month: MONTHLY_FEE,
        paid_on: new Date().toISOString().split('T')[0],
      }),
    })
    await refreshStudentPayments(selectedLead.id)
    setActing(false)
    fetchData()
  }

  async function handleDeletePayment() {
    if (!selectedLead || !selectedSubject) return
    setActing(true)
    const supabase = createClient()
    await supabase
      .from('fee_payments')
      .delete()
      .eq('lead_id', selectedLead.id)
      .eq('subject', selectedSubject)
      .eq('payment_year', paymentYear)
      .eq('payment_month', paymentMonth)
    await refreshStudentPayments(selectedLead.id)
    setActing(false)
    fetchData()
  }

  async function handleDeactivateSubject(subjectToDeactivate: string) {
    if (!selectedLead) return
    setActing(true)
    await fetch('/api/fees/deactivate-subject', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lead_id: selectedLead.id, subject: subjectToDeactivate }),
    })
    setActing(false)
    closeActionSheet()
    fetchData()
  }

  async function handleDiscontinueAll() {
    if (!selectedLead) return
    setActing(true)
    const subjects = selectedLead.enrolled_subjects ?? []
    for (const subj of subjects) {
      await fetch('/api/fees/deactivate-subject', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lead_id: selectedLead.id, subject: subj }),
      })
    }
    setActing(false)
    closeActionSheet()
    fetchData()
  }

  async function handleAddSubjectConfirm(enrollments: SubjectEnrollment[]) {
    if (!selectedLead) return
    setAddSubjectModalOpen(false)
    setActing(true)

    const supabase = createClient()
    const enrollNow = new Date()
    const today = enrollNow.toISOString().split('T')[0]
    const startYear = enrollNow.getFullYear()
    const startMonth = enrollNow.getMonth() + 1
    const newSubjects = enrollments.map(e => e.subject)
    const updatedSubjects = [...new Set([...(selectedLead.enrolled_subjects ?? []), ...newSubjects])]

    await supabase.from('leads').update({ enrolled_subjects: updatedSubjects }).eq('id', selectedLead.id)

    for (const enrollment of enrollments) {
      await supabase.from('student_subjects').upsert({
        lead_id: selectedLead.id,
        subject: enrollment.subject,
        enrolled_at: enrollNow.toISOString(),
        months_paid_upfront: enrollment.monthsPaid,
        is_active: true,
      }, { onConflict: 'lead_id,subject' })

      const fullMonths = Math.floor(enrollment.monthsPaid)
      const hasHalf = enrollment.monthsPaid % 1 !== 0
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

      await fetch('/api/fees/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          lead_id: selectedLead.id,
          subject: enrollment.subject,
          months,
          amount_per_month: MONTHLY_FEE,
          amounts_override: amounts,
          paid_on: today,
        }),
      })
    }

    setActing(false)
    closeActionSheet()
    fetchData()
  }

  // Month picker options: current real month + 2 ahead
  // (covers up to 3 months upfront paid at enrollment)
  function buildMonthOptions() {
    return [0, 1, 2].map(offset => {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1)
      return { year: d.getFullYear(), month: d.getMonth() + 1 }
    })
  }

  // Is the currently selected payment month already paid? Uses studentPayments (all months)
  const selectedMonthPaid = selectedLead && selectedSubject
    ? studentPayments.some(p =>
        p.lead_id === selectedLead.id &&
        p.subject === selectedSubject &&
        p.payment_year === paymentYear &&
        p.payment_month === paymentMonth
      )
    : false

  if (loading) {
    return (
      <div className="flex flex-col min-h-screen">
        <TopBar title="Enrolled" showBack />
        <div className="flex-1 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <TopBar title="Enrolled" showBack />

      <MonthSelector year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m) }} />

      <main className="flex-1 overflow-y-auto">
        {leads.length === 0 ? (
          <div className="flex items-center justify-center h-40">
            <p className="text-sm text-slate-400">No enrolled students yet.</p>
          </div>
        ) : (
          <div className="px-4 py-3 space-y-2">
            {leads.map(lead => (
              <EnrolledStudentCard
                key={lead.id}
                lead={lead}
                subjectPayments={Object.fromEntries(
                  (lead.enrolled_subjects ?? []).map(s => [
                    s,
                    paymentByLeadSubject[`${lead.id}:${s}`] ?? null,
                  ])
                )}
                monthsUnpaid={unpaidCounts[lead.id] ?? 0}
                onTap={() => openActionSheet(lead)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Action sheet */}
      <Modal
        open={!!selectedLead && actionStep !== null}
        onClose={closeActionSheet}
        title={selectedLead
          ? `${selectedLead.child_name}${selectedLead.child_surname ? ` ${selectedLead.child_surname}` : ''}`
          : ''}
      >
        {selectedLead && (
          <div className="space-y-4">

            {/* Step 1: Subject selector (only for dual-subject students) */}
            {actionStep === 'subject' && (
              <div className="space-y-3">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Which subject?</p>
                <div className="flex gap-2">
                  {(selectedLead.enrolled_subjects ?? []).map(subj => (
                    <button
                      key={subj}
                      onClick={() => { setSelectedSubject(subj); setActionStep('month') }}
                      className="flex-1 py-2.5 rounded-xl bg-violet-50 text-violet-700 text-sm font-semibold border border-violet-200 hover:bg-violet-100 transition-colors"
                    >
                      {subj}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 2: Month picker + actions */}
            {actionStep === 'month' && selectedSubject && (
              <div className="space-y-4">
                {/* Subject label */}
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                    {selectedSubject}
                  </p>
                  {(selectedLead.enrolled_subjects ?? []).length > 1 && (
                    <button
                      onClick={() => { setSelectedSubject(null); setActionStep('subject') }}
                      className="text-xs text-violet-600 font-medium"
                    >
                      Change subject
                    </button>
                  )}
                </div>

                {/* Month picker */}
                <div>
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">Payment covers</p>
                  <div className="space-y-1.5">
                    {buildMonthOptions().map(opt => {
                      const isSelected = opt.year === paymentYear && opt.month === paymentMonth
                      const isPaid = studentPayments.some(p =>
                        p.lead_id === selectedLead.id &&
                        p.subject === selectedSubject &&
                        p.payment_year === opt.year &&
                        p.payment_month === opt.month
                      )
                      return (
                        <button
                          key={`${opt.year}-${opt.month}`}
                          onClick={() => { setPaymentYear(opt.year); setPaymentMonth(opt.month) }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-sm transition-colors ${
                            isSelected
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-violet-300'
                          }`}
                        >
                          <span>{MONTH_NAMES[opt.month - 1]} {opt.year}</span>
                          {isPaid && (
                            <span className={`text-xs font-semibold ${isSelected ? 'text-violet-200' : 'text-green-600'}`}>
                              Paid
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Actions */}
                <div className="space-y-2 pt-1">
                  {!selectedMonthPaid && (
                    <button
                      onClick={handleMarkPaid}
                      disabled={acting}
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-green-50 hover:bg-green-100 disabled:opacity-50 transition-colors"
                    >
                      <svg className="w-4 h-4 text-green-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span className="text-sm text-green-800 font-medium">
                        Mark {selectedSubject} paid — {MONTH_NAMES[paymentMonth - 1]} {paymentYear}
                      </span>
                    </button>
                  )}

                  {selectedMonthPaid && (
                    <button
                      onClick={handleDeletePayment}
                      disabled={acting}
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-amber-50 disabled:opacity-50 transition-colors"
                    >
                      <svg className="w-4 h-4 text-amber-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      <span className="text-sm text-amber-700 font-medium">
                        Remove {selectedSubject} payment — {MONTH_NAMES[paymentMonth - 1]} {paymentYear}
                      </span>
                    </button>
                  )}

                  <div className="border-t border-slate-100 pt-2">
                    <button
                      onClick={() => setActionStep('manage')}
                      disabled={acting}
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-slate-50 disabled:opacity-50 transition-colors"
                    >
                      <svg className="w-4 h-4 text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <span className="text-sm text-slate-700 font-medium">Manage subjects</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Manage subjects step */}
            {actionStep === 'manage' && selectedLead && (
              <div className="space-y-2">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Manage subjects</p>
                  <button onClick={() => setActionStep('month')} className="text-xs text-violet-600 font-medium">Back</button>
                </div>

                {/* Add subject — only if they have < 2 */}
                {(selectedLead.enrolled_subjects ?? []).length < 2 && (
                  <button
                    onClick={() => { closeActionSheet(); setTimeout(() => setAddSubjectModalOpen(true), 200) }}
                    disabled={acting}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-violet-50 disabled:opacity-50 transition-colors border border-violet-200"
                  >
                    <svg className="w-4 h-4 text-violet-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                    <span className="text-sm text-violet-700 font-medium">
                      Add {(selectedLead.enrolled_subjects ?? []).includes('Math') ? 'English' : 'Math'}
                    </span>
                  </button>
                )}

                {/* Deactivate per subject */}
                {(selectedLead.enrolled_subjects ?? []).map(subj => (
                  <button
                    key={subj}
                    onClick={() => handleDeactivateSubject(subj)}
                    disabled={acting}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-amber-50 disabled:opacity-50 transition-colors"
                  >
                    <svg className="w-4 h-4 text-amber-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                    <span className="text-sm text-amber-700 font-medium">Deactivate {subj}</span>
                  </button>
                ))}

                {/* Discontinue all → Cold Lead */}
                <div className="border-t border-slate-100 pt-2">
                  <button
                    onClick={handleDiscontinueAll}
                    disabled={acting}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-red-50 disabled:opacity-50 transition-colors"
                  >
                    <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    <span className="text-sm text-red-600 font-medium">Discontinue — move to Cold Lead</span>
                  </button>
                </div>
              </div>
            )}

            {acting && (
              <div className="flex justify-center py-2">
                <div className="w-5 h-5 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Add subject modal (opened from manage step) */}
      {selectedLead && (
        <EnrollmentModal
          open={addSubjectModalOpen}
          onClose={() => setAddSubjectModalOpen(false)}
          onConfirm={handleAddSubjectConfirm}
          lockedSubjects={(selectedLead.enrolled_subjects ?? []) as EnrollableSubject[]}
        />
      )}
    </div>
  )
}
