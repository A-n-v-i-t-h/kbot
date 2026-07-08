'use client'

import Link from 'next/link'
import { Lead } from '@/lib/supabase/types'
import Badge from '@/components/ui/Badge'

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const days = Math.floor(diff / 86400000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days}d ago`
  const weeks = Math.floor(days / 7)
  if (weeks < 5) return `${weeks}w ago`
  const months = Math.floor(days / 30)
  return `${months}mo ago`
}

function isOverdue(followup_date: string | null): boolean {
  if (!followup_date) return false
  return new Date(followup_date) < new Date(new Date().toDateString())
}

function isDueToday(followup_date: string | null): boolean {
  if (!followup_date) return false
  return followup_date === new Date().toISOString().split('T')[0]
}

interface LeadCardProps {
  lead: Lead
  onMoveToCold?: () => void
  onRefresh?: () => void
}

export default function LeadCard({ lead, onMoveToCold }: LeadCardProps) {
  const overdue = isOverdue(lead.followup_date)
  const dueToday = isDueToday(lead.followup_date)

  return (
    <div className="relative group">
      <Link href={`/dashboard/${lead.id}`} className="block">
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 hover:border-violet-300 hover:shadow-sm transition-all active:scale-[0.99]">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-slate-900 text-sm truncate">{lead.child_name}</p>
              <p className="text-xs text-slate-500 truncate">{lead.parent_name}</p>
            </div>
            <Badge status={lead.status} />
          </div>

          <div className="flex items-center gap-3 mt-2 flex-wrap">
            {lead.subject && (
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                {lead.subject}
              </span>
            )}

            {lead.phone && (
              <a
                href={`tel:${lead.phone}`}
                onClick={e => e.stopPropagation()}
                className="text-xs text-violet-600 hover:text-violet-800 flex items-center gap-1"
              >
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                {lead.phone}
              </a>
            )}

            <span className="text-xs text-slate-400 ml-auto">{timeAgo(lead.created_at)}</span>
          </div>

          {/* Follow-up reminder row */}
          {lead.followup_date && (
            <div className={`mt-2 text-xs flex items-center gap-1.5 px-2 py-1 rounded-lg w-fit ${
              overdue   ? 'bg-red-50 text-red-600' :
              dueToday  ? 'bg-amber-50 text-amber-600' :
                          'bg-slate-50 text-slate-400'
            }`}>
              <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="font-medium">
                {overdue ? 'Overdue' : dueToday ? 'Follow-up today' : 'Follow-up'} ·{' '}
                {new Date(lead.followup_date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </span>
            </div>
          )}
        </div>
      </Link>

      {/* Move to Cold button — tap-friendly, shown always on mobile, hover on desktop */}
      {onMoveToCold && (
        <button
          onClick={e => { e.preventDefault(); onMoveToCold() }}
          className="absolute right-2 bottom-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 bg-white border border-slate-200 rounded-lg px-2 py-1 shadow-sm"
          title="Move to Cold Lead"
        >
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 12H4M4 12l4-4M4 12l4 4" />
          </svg>
          Cold
        </button>
      )}
    </div>
  )
}
