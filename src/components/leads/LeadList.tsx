'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Lead, LeadStatus } from '@/lib/supabase/types'
import LeadCard from './LeadCard'

interface LeadListProps {
  statuses: LeadStatus[]
  emptyMessage: string
}

export default function LeadList({ statuses, emptyMessage }: LeadListProps) {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  // drag-and-drop state
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropActive, setDropActive] = useState(false)

  const fetchLeads = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase
      .from('leads')
      .select('*')
      .in('status', statuses)
      .order('created_at', { ascending: false })
    setLeads(data ?? [])
    setLoading(false)
  }, [statuses.join(',')])  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLoading(true)
    fetchLeads()
  }, [fetchLeads])

  async function moveToCold(id: string) {
    const supabase = createClient()
    await supabase.from('leads').update({ status: 'Cold Lead' }).eq('id', id)
    await fetchLeads()
  }

  // ── Drag handlers (desktop) ──────────────────────────────────────────
  function handleDragStart(e: React.DragEvent, id: string) {
    setDraggingId(id)
    e.dataTransfer.effectAllowed = 'move'
  }

  function handleDragEnd() {
    setDraggingId(null)
    setDropActive(false)
  }

  function handleDropZoneDragOver(e: React.DragEvent) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDropActive(true)
  }

  function handleDropZoneDragLeave() {
    setDropActive(false)
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDropActive(false)
    if (draggingId) {
      await moveToCold(draggingId)
      setDraggingId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-6 h-6 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const showDropZone = statuses.includes('New Enquiry') || statuses.includes('Follow-up Pending') || statuses.includes('Follow-up Done')

  return (
    <div className="flex flex-col min-h-0">
      {/* Lead cards */}
      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-4 space-y-2">
        {leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-slate-400 text-sm">{emptyMessage}</p>
          </div>
        ) : (
          leads.map(lead => (
            <div
              key={lead.id}
              draggable={showDropZone}
              onDragStart={showDropZone ? e => handleDragStart(e, lead.id) : undefined}
              onDragEnd={showDropZone ? handleDragEnd : undefined}
              className={showDropZone ? 'cursor-grab active:cursor-grabbing' : ''}
            >
              <LeadCard
                lead={lead}
                onMoveToCold={showDropZone ? () => moveToCold(lead.id) : undefined}
                onRefresh={fetchLeads}
              />
            </div>
          ))
        )}
      </div>

      {/* Cold drop zone — only shown on enquiries page */}
      {showDropZone && (
        <div
          onDragOver={handleDropZoneDragOver}
          onDragLeave={handleDropZoneDragLeave}
          onDrop={handleDrop}
          className={`mx-4 mb-6 flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed py-4 transition-all ${
            dropActive
              ? 'border-slate-500 bg-slate-100 scale-[1.01]'
              : draggingId
              ? 'border-slate-400 bg-slate-50'
              : 'border-slate-200 bg-transparent'
          }`}
        >
          <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 12H4M4 12l4-4M4 12l4 4" />
          </svg>
          <span className={`text-sm font-medium ${dropActive ? 'text-slate-700' : 'text-slate-400'}`}>
            {dropActive ? 'Drop to move to Cold' : 'Drag here to mark as Cold Lead'}
          </span>
        </div>
      )}
    </div>
  )
}
