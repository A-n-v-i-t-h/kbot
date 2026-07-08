'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CallNote } from '@/lib/supabase/types'
import Modal from '@/components/ui/Modal'
import CallNoteForm from '@/components/leads/CallNoteForm'

interface CallNoteListProps {
  notes: CallNote[]
  onRefresh: () => void
}

export default function CallNoteList({ notes, onRefresh }: CallNoteListProps) {
  const [selected, setSelected] = useState<CallNote | null>(null)
  const [mode, setMode] = useState<'actions' | 'edit' | null>(null)
  const [deleting, setDeleting] = useState(false)

  function openActions(note: CallNote) {
    setSelected(note)
    setMode('actions')
  }

  function close() {
    setSelected(null)
    setMode(null)
  }

  async function handleDelete() {
    if (!selected) return
    setDeleting(true)
    const supabase = createClient()
    await supabase.from('call_notes').delete().eq('id', selected.id)
    setDeleting(false)
    close()
    onRefresh()
  }

  if (notes.length === 0) {
    return <p className="text-sm text-slate-400 text-center py-4">No updates yet</p>
  }

  return (
    <>
      <div className="space-y-3">
        {notes.map(n => (
          <button
            key={n.id}
            onClick={() => openActions(n)}
            className="w-full text-left bg-slate-50 rounded-xl px-4 py-3 hover:bg-slate-100 active:scale-[0.99] transition-all"
          >
            <p className="text-sm text-slate-800 whitespace-pre-wrap">{n.note}</p>
            <p className="text-xs text-slate-400 mt-2">
              {new Date(n.called_at).toLocaleString('en-IN', {
                day: 'numeric', month: 'short', year: 'numeric',
                hour: '2-digit', minute: '2-digit',
              })}
            </p>
          </button>
        ))}
      </div>

      {/* Action sheet */}
      <Modal open={mode === 'actions'} onClose={close} title="Update">
        {selected && (
          <div className="space-y-2">
            <p className="text-sm text-slate-600 bg-slate-50 rounded-xl px-3 py-2 whitespace-pre-wrap line-clamp-3">{selected.note}</p>
            <button
              onClick={() => setMode('edit')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors"
            >
              <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Edit
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-red-50 text-red-600 text-sm font-medium transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        )}
      </Modal>

      {/* Edit modal */}
      <Modal open={mode === 'edit'} onClose={close} title="Edit Update">
        {selected && (
          <CallNoteForm
            leadId={selected.lead_id}
            editNote={selected}
            onSaved={() => { close(); onRefresh() }}
          />
        )}
      </Modal>
    </>
  )
}
