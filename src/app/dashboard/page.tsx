'use client'

import Link from 'next/link'
import { useMemo, useEffect, useState } from 'react'
import TopBar from '@/components/layout/TopBar'
import { useLeads } from '@/hooks/useLeads'
import { GROUP_STATUSES } from '@/lib/constants'
import { createClient } from '@/lib/supabase/client'

interface GroupCardProps {
  href: string
  title: string
  count: number
  subtitle: string
  dotColor: string
  textColor: string
  bgColor: string
  borderColor: string
  alert?: string
}

function GroupCard({ href, title, count, subtitle, dotColor, textColor, bgColor, borderColor, alert }: GroupCardProps) {
  return (
    <Link href={href}>
      <div className={`rounded-2xl border ${borderColor} ${bgColor} px-5 py-4 flex items-center justify-between active:scale-[0.98] transition-transform`}>
        <div className="flex items-center gap-3">
          <span className={`w-3 h-3 rounded-full ${dotColor}`} />
          <div>
            <p className={`font-semibold text-base ${textColor}`}>{title}</p>
            <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
            {alert && (
              <p className="text-xs text-amber-600 font-medium mt-1">{alert}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-2xl font-bold ${textColor}`}>{count}</span>
          <svg className="w-5 h-5 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </Link>
  )
}

export default function DashboardPage() {
  const { leads, loading } = useLeads()
  const [autoColdCount, setAutoColdCount] = useState(0)

  useEffect(() => {
    async function checkAutoCold() {
      const supabase = createClient()
      const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString()
      const { count } = await supabase
        .from('call_notes')
        .select('id', { count: 'exact', head: true })
        .like('note', 'Auto-moved to Cold Lead%')
        .gte('created_at', sevenDaysAgo)
      setAutoColdCount(count ?? 0)
    }
    checkAutoCold()
  }, [])

  const today = new Date().toISOString().split('T')[0]

  const counts = useMemo(() => ({
    enquiries: leads.filter(l => GROUP_STATUSES['Enquiries'].includes(l.status)).length,
    cold:      leads.filter(l => l.status === 'Cold Lead').length,
    enrolled:  leads.filter(l => l.status === 'Enrolled').length,
  }), [leads])

  const dueToday = useMemo(
    () => leads.filter(l =>
      l.followup_date === today &&
      GROUP_STATUSES['Enquiries'].includes(l.status)
    ).length,
    [leads, today]
  )

  const overdue = useMemo(
    () => leads.filter(l =>
      l.followup_date != null &&
      l.followup_date < today &&
      GROUP_STATUSES['Enquiries'].includes(l.status)
    ).length,
    [leads, today]
  )

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <TopBar title="Kbot" />

      <main className="flex-1 px-4 pt-5 pb-8 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            <GroupCard
              href="/dashboard/enquiries"
              title="Enquiries"
              count={counts.enquiries}
              subtitle="Active leads"
              dotColor="bg-blue-500"
              textColor="text-blue-700"
              bgColor="bg-blue-50"
              borderColor="border-blue-100"
              alert={
                overdue > 0 ? `${overdue} overdue follow-up${overdue > 1 ? 's' : ''}` :
                dueToday > 0 ? `${dueToday} follow-up${dueToday > 1 ? 's' : ''} due today` :
                undefined
              }
            />

            <GroupCard
              href="/dashboard/cold"
              title="Cold Leads"
              count={counts.cold}
              subtitle="Not interested right now"
              dotColor="bg-slate-400"
              textColor="text-slate-600"
              bgColor="bg-white"
              borderColor="border-slate-200"
              alert={autoColdCount > 0 ? `${autoColdCount} auto-moved (fee overdue)` : undefined}
            />

            <GroupCard
              href="/dashboard/enrolled"
              title="Enrolled"
              count={counts.enrolled}
              subtitle="Students enrolled"
              dotColor="bg-purple-500"
              textColor="text-purple-700"
              bgColor="bg-purple-50"
              borderColor="border-purple-100"
            />
          </>
        )}
      </main>
    </div>
  )
}
