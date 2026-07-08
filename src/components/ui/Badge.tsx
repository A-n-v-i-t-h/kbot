import { LeadStatus } from '@/lib/supabase/types'
import { STATUS_COLORS } from '@/lib/constants'

interface BadgeProps {
  status: LeadStatus
}

export default function Badge({ status }: BadgeProps) {
  const colors = STATUS_COLORS[status]
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${colors.bg} ${colors.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
      {status}
    </span>
  )
}
