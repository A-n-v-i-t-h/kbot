'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Lead, LeadStatus } from '@/lib/supabase/types'

export function useLeads() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)

  const fetchLeads = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase
      .from('leads')
      .select('*')
      .order('created_at', { ascending: false })
    setLeads(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    setLoading(true)
    fetchLeads()
  }, [fetchLeads])

  const updateStatus = useCallback(async (id: string, status: LeadStatus, followup_date?: string | null) => {
    const supabase = createClient()
    const updates: Partial<Lead> = { status }
    if (followup_date !== undefined) updates.followup_date = followup_date
    if (status === 'Enrolled') updates.enrolled_at = new Date().toISOString()

    await supabase.from('leads').update(updates).eq('id', id)
    await fetchLeads()
  }, [fetchLeads])

  return { leads, loading, refetch: fetchLeads, updateStatus }
}
