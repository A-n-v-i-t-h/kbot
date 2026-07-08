export type LeadStatus =
  | 'New Enquiry'
  | 'Follow-up Pending'
  | 'Follow-up Done'
  | 'Cold Lead'
  | 'Enrolled'

export type EnrollableSubject = 'Math' | 'English'

export interface Lead {
  id: string
  created_at: string
  updated_at: string
  parent_name: string
  child_name: string
  child_surname: string | null
  child_dob: string | null
  child_grade: string | null
  phone: string | null
  subject: string | null
  area: string | null
  source: string | null
  status: LeadStatus
  followup_date: string | null
  enrolled_at: string | null
  // Legacy — kept for backward compat during rollout
  enrolled_subject: string | null
  enrolled_months_paid: number | null
  // New — array of active enrolled subjects e.g. ['Math'] | ['English'] | ['Math','English']
  enrolled_subjects: string[]
}

export interface StudentSubject {
  id: string
  created_at: string
  lead_id: string
  subject: EnrollableSubject
  enrolled_at: string
  months_paid_upfront: number
  is_active: boolean
}

export interface CallNote {
  id: string
  created_at: string
  lead_id: string
  author_id: string | null
  note: string
  called_at: string
}

export interface FeePayment {
  id: string
  created_at: string
  lead_id: string
  subject: EnrollableSubject | null   // null on legacy pre-migration rows
  payment_year: number
  payment_month: number
  amount_paid: number
  screenshot_url: string | null
  upi_ref: string | null
  paid_on: string
  confirmed_by: string | null
  confirmed_at: string | null
  extracted_sender_name: string | null
  extracted_phone: string | null
  extracted_amount: number | null
  extracted_date: string | null
}
