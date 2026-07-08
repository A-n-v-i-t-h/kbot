import TopBar from '@/components/layout/TopBar'
import LeadList from '@/components/leads/LeadList'

export default function EnquiriesPage() {
  return (
    <div className="flex flex-col h-screen bg-slate-50">
      <TopBar title="Enquiries" showBack />
      <div className="flex-1 overflow-hidden">
        <LeadList
          statuses={['New Enquiry', 'Follow-up Pending', 'Follow-up Done']}
          emptyMessage="No active enquiries"
        />
      </div>
    </div>
  )
}
