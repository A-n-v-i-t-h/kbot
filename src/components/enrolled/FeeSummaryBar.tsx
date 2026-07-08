import { Lead, FeePayment } from '@/lib/supabase/types'

interface FeeSummaryBarProps {
  leads: Lead[]
  payments: FeePayment[]   // already filtered to selected month + confirmed only
}

export default function FeeSummaryBar({ leads, payments }: FeeSummaryBarProps) {
  // Each enrolled subject for each student is one "slot"
  const totalSlots = leads.reduce((acc, l) => acc + (l.enrolled_subjects?.length ?? 0), 0)
  const paidSlots = payments.length
  const unpaidSlots = totalSlots - paidSlots

  return (
    <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center gap-4">
      <div className="text-center">
        <p className="text-lg font-bold text-green-600">{paidSlots}</p>
        <p className="text-xs text-slate-500">paid</p>
      </div>
      <div className="w-px h-8 bg-slate-200" />
      <div className="text-center">
        <p className="text-lg font-bold text-red-500">{unpaidSlots}</p>
        <p className="text-xs text-slate-500">unpaid</p>
      </div>
      <div className="w-px h-8 bg-slate-200" />
      <div className="text-center">
        <p className="text-lg font-bold text-slate-600">{totalSlots}</p>
        <p className="text-xs text-slate-500">total slots</p>
      </div>
    </div>
  )
}
