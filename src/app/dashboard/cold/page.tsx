import TopBar from '@/components/layout/TopBar'
import LeadList from '@/components/leads/LeadList'

export default function ColdLeadsPage() {
  return (
    <div className="flex flex-col h-screen bg-slate-50">
      <TopBar title="Cold Leads" showBack />
      <div className="flex-1 overflow-hidden">
        <LeadList
          statuses={['Cold Lead']}
          emptyMessage="No cold leads"
        />
      </div>
    </div>
  )
}
