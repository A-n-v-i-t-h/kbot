'use client'

import { useState, useEffect } from 'react'
import Modal from '@/components/ui/Modal'
import { EnrollableSubject } from '@/lib/supabase/types'
import { MONTHS_OPTIONS } from '@/lib/constants'

export interface SubjectEnrollment {
  subject: EnrollableSubject
  monthsPaid: number
}

interface EnrollmentModalProps {
  open: boolean
  onClose: () => void
  onConfirm: (enrollments: SubjectEnrollment[]) => void
  defaultSubject?: string | null
  // When adding a second subject to an already-enrolled student,
  // lock out the subject they already have
  lockedSubjects?: EnrollableSubject[]
}

export default function EnrollmentModal({
  open,
  onClose,
  onConfirm,
  defaultSubject,
  lockedSubjects = [],
}: EnrollmentModalProps) {
  const [mathSelected, setMathSelected] = useState(false)
  const [englishSelected, setEnglishSelected] = useState(false)
  const [mathMonths, setMathMonths] = useState<number>(1)
  const [englishMonths, setEnglishMonths] = useState<number>(1)

  // Pre-tick based on defaultSubject whenever modal opens
  useEffect(() => {
    if (!open) return
    const sub = defaultSubject?.toLowerCase()
    setMathSelected(sub === 'math' || sub === 'both')
    setEnglishSelected(sub === 'english' || sub === 'both')
    setMathMonths(1)
    setEnglishMonths(1)
  }, [open, defaultSubject])

  const canConfirm = mathSelected || englishSelected

  function handleConfirm() {
    const enrollments: SubjectEnrollment[] = []
    if (mathSelected) enrollments.push({ subject: 'Math', monthsPaid: mathMonths })
    if (englishSelected) enrollments.push({ subject: 'English', monthsPaid: englishMonths })
    onConfirm(enrollments)
  }

  const mathLocked = lockedSubjects.includes('Math')
  const englishLocked = lockedSubjects.includes('English')

  return (
    <Modal open={open} onClose={onClose} title="Enrollment Details">
      <div className="space-y-5">

        {/* Subject toggles */}
        <div>
          <p className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wide">Subject(s)</p>
          <div className="flex gap-2">
            <button
              onClick={() => !mathLocked && setMathSelected(v => !v)}
              disabled={mathLocked}
              className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                mathLocked
                  ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                  : mathSelected
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-violet-300'
              }`}
            >
              Math {mathLocked ? '(enrolled)' : ''}
            </button>
            <button
              onClick={() => !englishLocked && setEnglishSelected(v => !v)}
              disabled={englishLocked}
              className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                englishLocked
                  ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                  : englishSelected
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-violet-300'
              }`}
            >
              English {englishLocked ? '(enrolled)' : ''}
            </button>
          </div>
        </div>

        {/* Math months */}
        {mathSelected && (
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wide">Math — months paid upfront</p>
            <div className="grid grid-cols-5 gap-1.5">
              {MONTHS_OPTIONS.map(m => (
                <button
                  key={m}
                  onClick={() => setMathMonths(m)}
                  className={`py-3 rounded-xl text-sm font-bold border transition-colors ${
                    mathMonths === m
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-violet-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* English months */}
        {englishSelected && (
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wide">English — months paid upfront</p>
            <div className="grid grid-cols-5 gap-1.5">
              {MONTHS_OPTIONS.map(m => (
                <button
                  key={m}
                  onClick={() => setEnglishMonths(m)}
                  className={`py-3 rounded-xl text-sm font-bold border transition-colors ${
                    englishMonths === m
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-violet-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={handleConfirm}
          disabled={!canConfirm}
          className="w-full py-2.5 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 active:scale-[0.98] transition-all disabled:opacity-40"
        >
          Confirm Enrollment
        </button>
      </div>
    </Modal>
  )
}
