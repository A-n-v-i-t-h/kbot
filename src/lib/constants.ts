import { LeadStatus } from './supabase/types'

// All DB statuses (used for status picker on lead detail)
export const LEAD_STATUSES: LeadStatus[] = [
  'New Enquiry',
  'Follow-up Pending',
  'Follow-up Done',
  'Cold Lead',
  'Enrolled',
]

// Dashboard groups — "Enquiries" bundles the three active enquiry stages
export type DisplayGroup = 'Enquiries' | 'Cold Lead' | 'Enrolled'

export const DISPLAY_GROUPS: DisplayGroup[] = ['Enquiries', 'Cold Lead', 'Enrolled']

// Which DB statuses belong to each display group
export const GROUP_STATUSES: Record<DisplayGroup, LeadStatus[]> = {
  'Enquiries': ['New Enquiry', 'Follow-up Pending', 'Follow-up Done'],
  'Cold Lead': ['Cold Lead'],
  'Enrolled':  ['Enrolled'],
}

export const GROUP_COLORS: Record<DisplayGroup, { bg: string; text: string; dot: string }> = {
  'Enquiries': { bg: 'bg-blue-50',   text: 'text-blue-700',   dot: 'bg-blue-500'   },
  'Cold Lead': { bg: 'bg-slate-100', text: 'text-slate-500',  dot: 'bg-slate-400'  },
  'Enrolled':  { bg: 'bg-purple-50', text: 'text-purple-700', dot: 'bg-purple-500' },
}

export const STATUS_COLORS: Record<LeadStatus, { bg: string; text: string; dot: string }> = {
  'New Enquiry':       { bg: 'bg-blue-50',   text: 'text-blue-700',   dot: 'bg-blue-500'   },
  'Follow-up Pending': { bg: 'bg-amber-50',  text: 'text-amber-700',  dot: 'bg-amber-500'  },
  'Follow-up Done':    { bg: 'bg-green-50',  text: 'text-green-700',  dot: 'bg-green-500'  },
  'Cold Lead':         { bg: 'bg-slate-100', text: 'text-slate-500',  dot: 'bg-slate-400'  },
  'Enrolled':          { bg: 'bg-purple-50', text: 'text-purple-700', dot: 'bg-purple-500' },
}

// Fee tracker — 'Both' removed; each subject is tracked independently at a
// flat per-subject monthly fee. Set NEXT_PUBLIC_MONTHLY_FEE to your centre's rate.
export const MONTHLY_FEE = Number(process.env.NEXT_PUBLIC_MONTHLY_FEE ?? 1000)

export function getMonthlyFee(_subject: string | null): number {
  return MONTHLY_FEE
}

// Enrollable subjects (never 'Both' — that becomes two separate rows)
export const ENROLLABLE_SUBJECTS = ['Math', 'English'] as const

// Upfront months options
export const MONTHS_OPTIONS = [1, 1.5, 2, 2.5, 3] as const
