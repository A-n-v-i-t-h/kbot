'use client'

import { useState, useRef } from 'react'
import Modal from '@/components/ui/Modal'
import { Lead } from '@/lib/supabase/types'
import { MONTHLY_FEE } from '@/lib/constants'

type Step = 'idle' | 'uploading' | 'reviewing' | 'selecting-subject' | 'selecting-month' | 'confirming' | 'done' | 'error'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

interface ExtractedData {
  sender_name: string | null
  phone: string | null
  amount: number | null
  date: string | null
  upi_ref: string | null
}

interface UpiUploadModalProps {
  open: boolean
  onClose: () => void
  enrolledLeads: Lead[]
  currentYear: number
  currentMonth: number
  onConfirmed: () => void
}

export default function UpiUploadModal({ open, onClose, enrolledLeads, currentYear, currentMonth, onConfirmed }: UpiUploadModalProps) {
  const [step, setStep] = useState<Step>('idle')
  const [error, setError] = useState('')
  const [extracted, setExtracted] = useState<ExtractedData | null>(null)
  const [screenshotUrl, setScreenshotUrl] = useState('')
  const [matchedLead, setMatchedLead] = useState<Lead | null>(null)
  const [selectedLeadId, setSelectedLeadId] = useState('')
  const [selectedSubject, setSelectedSubject] = useState('')
  // Payment month — defaults to currently viewed month, staff can override
  const [paymentYear, setPaymentYear] = useState(currentYear)
  const [paymentMonth, setPaymentMonth] = useState(currentMonth)
  const fileRef = useRef<HTMLInputElement>(null)

  function reset() {
    setStep('idle')
    setError('')
    setExtracted(null)
    setScreenshotUrl('')
    setMatchedLead(null)
    setSelectedLeadId('')
    setSelectedSubject('')
    setPaymentYear(currentYear)
    setPaymentMonth(currentMonth)
  }

  function handleClose() {
    reset()
    onClose()
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setStep('uploading')
    setError('')

    try {
      const formData = new FormData()
      formData.append('screenshot', file)

      const res = await fetch('/api/fees/extract-screenshot', { method: 'POST', body: formData })
      const data = await res.json()

      if (!res.ok) throw new Error(data.error || 'Upload failed')

      setExtracted(data.extracted)
      setScreenshotUrl(data.screenshot_url)
      setMatchedLead(data.matched_lead ?? null)
      setSelectedLeadId(data.matched_lead?.id ?? '')
      setStep('reviewing')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
      setStep('error')
    }
  }

  function handleContinueFromReview() {
    const lead = enrolledLeads.find(l => l.id === selectedLeadId)
    const subjects = lead?.enrolled_subjects ?? []

    // Default to currently viewed month
    setPaymentYear(currentYear)
    setPaymentMonth(currentMonth)

    if (subjects.length === 1) {
      setSelectedSubject(subjects[0])
      setStep('selecting-month')
    } else {
      setSelectedSubject('')
      setStep('selecting-subject')
    }
  }

  async function handleConfirm() {
    if (!selectedLeadId || !selectedSubject) return
    setStep('confirming')

    try {
      const res = await fetch('/api/fees/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          lead_id: selectedLeadId,
          subject: selectedSubject,
          months: [{ year: paymentYear, month: paymentMonth }],
          amount_per_month: MONTHLY_FEE,
          screenshot_url: screenshotUrl,
          upi_ref: extracted?.upi_ref,
          paid_on: new Date().toISOString().split('T')[0],
          extracted_sender_name: extracted?.sender_name,
          extracted_phone: extracted?.phone,
          extracted_amount: extracted?.amount,
          extracted_date: extracted?.date,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Confirm failed')

      setStep('done')
      setTimeout(() => { handleClose(); onConfirmed() }, 1500)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
      setStep('error')
    }
  }

  // Month options: currently viewed month ±2
  const monthOptions = [-2, -1, 0, 1, 2].map(offset => {
    const d = new Date(currentYear, currentMonth - 1 + offset, 1)
    return { year: d.getFullYear(), month: d.getMonth() + 1 }
  })

  const selectedLead = enrolledLeads.find(l => l.id === selectedLeadId) ?? null

  return (
    <Modal open={open} onClose={handleClose} title="Upload UPI Screenshot">

      {step === 'idle' && (
        <div className="space-y-4">
          <p className="text-sm text-slate-500">Take a photo or select a UPI payment screenshot. Claude will read it and match it to the right student.</p>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileChange} />
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-xl py-8 text-slate-500 hover:border-violet-400 hover:text-violet-600 transition-colors"
          >
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-sm font-medium">Select screenshot</span>
          </button>
        </div>
      )}

      {step === 'uploading' && (
        <div className="flex flex-col items-center justify-center py-10 gap-3">
          <div className="w-8 h-8 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500">Reading screenshot…</p>
        </div>
      )}

      {step === 'reviewing' && (
        <div className="space-y-4">
          {/* Extracted info */}
          <div className="bg-slate-50 rounded-xl px-4 py-3 space-y-1">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">Extracted from screenshot</p>
            {extracted?.sender_name && <p className="text-sm text-slate-800"><span className="text-slate-500">Sender:</span> {extracted.sender_name}</p>}
            {extracted?.phone && <p className="text-sm text-slate-800"><span className="text-slate-500">Phone:</span> {extracted.phone}</p>}
            {extracted?.amount && <p className="text-sm text-slate-800"><span className="text-slate-500">Amount:</span> ₹{extracted.amount.toLocaleString('en-IN')}</p>}
            {extracted?.date && <p className="text-sm text-slate-800"><span className="text-slate-500">Date:</span> {extracted.date}</p>}
            {!extracted?.sender_name && !extracted?.amount && (
              <p className="text-sm text-slate-400 italic">Could not extract data — please select student manually.</p>
            )}
          </div>

          {/* Student match */}
          <div>
            <label className="block text-xs font-medium text-slate-500 uppercase tracking-wide mb-1.5">
              {matchedLead ? 'Matched student' : 'Select student'}
            </label>
            <select
              value={selectedLeadId}
              onChange={e => setSelectedLeadId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="">— Select student —</option>
              {enrolledLeads.map(l => (
                <option key={l.id} value={l.id}>
                  {l.child_name}{l.child_surname ? ` ${l.child_surname}` : ''} ({l.parent_name})
                </option>
              ))}
            </select>
            {matchedLead && <p className="text-xs text-green-600 mt-1">Auto-matched by phone number</p>}
          </div>

          <button
            disabled={!selectedLeadId}
            onClick={handleContinueFromReview}
            className="w-full py-2.5 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 disabled:opacity-50 transition-colors"
          >
            Continue
          </button>
        </div>
      )}

      {/* Subject selector — only shown for dual-subject students */}
      {step === 'selecting-subject' && selectedLead && (
        <div className="space-y-4">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Which subject is this payment for?</p>
          <div className="flex gap-2">
            {(selectedLead.enrolled_subjects ?? []).map(subj => (
              <button
                key={subj}
                onClick={() => { setSelectedSubject(subj); setStep('selecting-month') }}
                className="flex-1 py-3 rounded-xl bg-violet-50 text-violet-700 text-sm font-semibold border border-violet-200 hover:bg-violet-100 transition-colors"
              >
                {subj}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Month picker */}
      {step === 'selecting-month' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              {selectedSubject} — payment covers
            </p>
            {(selectedLead?.enrolled_subjects?.length ?? 0) > 1 && (
              <button
                onClick={() => { setSelectedSubject(''); setStep('selecting-subject') }}
                className="text-xs text-violet-600 font-medium"
              >
                Change subject
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {monthOptions.map(opt => {
              const isSelected = opt.year === paymentYear && opt.month === paymentMonth
              return (
                <button
                  key={`${opt.year}-${opt.month}`}
                  onClick={() => { setPaymentYear(opt.year); setPaymentMonth(opt.month) }}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium text-left transition-colors ${
                    isSelected
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-violet-300'
                  }`}
                >
                  {MONTH_NAMES[opt.month - 1]} {opt.year}
                </button>
              )
            })}
          </div>

          <button
            onClick={handleConfirm}
            className="w-full py-2.5 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 transition-colors"
          >
            Confirm — {selectedSubject} — {MONTH_NAMES[paymentMonth - 1]} {paymentYear}
          </button>
        </div>
      )}

      {step === 'confirming' && (
        <div className="flex flex-col items-center justify-center py-10 gap-3">
          <div className="w-8 h-8 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500">Saving payment…</p>
        </div>
      )}

      {step === 'done' && (
        <div className="flex flex-col items-center justify-center py-10 gap-3">
          <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
            <svg className="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-slate-800">Payment recorded</p>
        </div>
      )}

      {step === 'error' && (
        <div className="space-y-4">
          <p className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3">{error}</p>
          <button onClick={reset} className="w-full py-2.5 bg-slate-100 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-200 transition-colors">
            Try again
          </button>
        </div>
      )}
    </Modal>
  )
}
