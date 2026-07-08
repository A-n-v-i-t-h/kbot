import { Lead, FeePayment } from '@/lib/supabase/types'

interface EnrolledStudentCardProps {
  lead: Lead
  subjectPayments: Record<string, FeePayment | null>  // keyed by subject ('Math' | 'English')
  monthsUnpaid: number
  onTap: () => void
}

export default function EnrolledStudentCard({ lead, subjectPayments, monthsUnpaid, onTap }: EnrolledStudentCardProps) {
  const enrolledSubjects = lead.enrolled_subjects ?? []

  return (
    <button
      onClick={onTap}
      className="w-full text-left bg-white border border-slate-200 rounded-xl px-4 py-3 transition-all active:scale-[0.99] hover:border-violet-300"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900 text-sm truncate">
            {lead.child_name}{lead.child_surname ? ` ${lead.child_surname}` : ''}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {lead.parent_name}{lead.child_grade ? ` · Grade ${lead.child_grade}` : ''}
          </p>
        </div>

        {/* Per-subject paid badges */}
        <div className="flex flex-col gap-1 items-end shrink-0">
          {enrolledSubjects.map(subj => {
            const payment = subjectPayments[subj]
            const paid = !!payment?.confirmed_at
            return (
              <span
                key={subj}
                className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
                  paid
                    ? 'bg-green-500 text-white'
                    : 'bg-red-100 text-red-700 border border-red-200'
                }`}
              >
                {subj} {paid ? '✓' : '✗'}
              </span>
            )
          })}
        </div>
      </div>

      {/* Overdue warning */}
      {monthsUnpaid >= 2 && (
        <p className="mt-1.5 text-xs text-amber-600 font-medium">
          {monthsUnpaid} month{monthsUnpaid > 1 ? 's' : ''} overdue
        </p>
      )}
    </button>
  )
}
