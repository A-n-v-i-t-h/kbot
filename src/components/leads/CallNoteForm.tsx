'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CallNote } from '@/lib/supabase/types'

interface CallNoteFormProps {
  leadId: string
  editNote?: CallNote        // if provided, we're editing an existing note
  onSaved: () => void
}

export default function CallNoteForm({ leadId, editNote, onSaved }: CallNoteFormProps) {
  const [note, setNote] = useState(editNote?.note ?? '')
  const [calledAt, setCalledAt] = useState(() => {
    if (editNote) {
      const d = new Date(editNote.called_at)
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
      return d.toISOString().slice(0, 16)
    }
    const now = new Date()
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
    return now.toISOString().slice(0, 16)
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!note.trim()) return
    setSaving(true)
    setError('')

    const supabase = createClient()

    if (editNote) {
      const { error } = await supabase
        .from('call_notes')
        .update({ note: note.trim(), called_at: new Date(calledAt).toISOString() })
        .eq('id', editNote.id)
      if (error) { setError('Failed to save. Try again.'); setSaving(false); return }
    } else {
      const { data: { user } } = await supabase.auth.getUser()
      const { error } = await supabase.from('call_notes').insert({
        lead_id: leadId,
        note: note.trim(),
        called_at: new Date(calledAt).toISOString(),
        author_id: user?.id ?? null,
      })
      if (error) { setError('Failed to save. Try again.'); setSaving(false); return }
    }

    setSaving(false)
    onSaved()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Note</label>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          rows={4}
          placeholder="What did they say? Interested in Maths only, wants to start next month..."
          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 resize-none focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Called at</label>
        <input
          type="datetime-local"
          value={calledAt}
          onChange={e => setCalledAt(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
        />
      </div>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <button
        type="submit"
        disabled={saving || !note.trim()}
        className="w-full bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl text-sm transition-colors"
      >
        {saving ? 'Saving…' : editNote ? 'Save changes' : 'Save Note'}
      </button>
    </form>
  )
}
