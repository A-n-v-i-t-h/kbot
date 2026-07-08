import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'

const EXTRACT_PROMPT = `You are a UPI payment receipt parser. Extract fields from this payment screenshot and respond with ONLY valid JSON — no markdown, no explanation, just the JSON object.

{
  "sender_name": "full name of the person who sent money, or null",
  "phone": "10-digit Indian mobile number visible in screenshot (digits only, no +91 prefix), or null",
  "amount": integer rupee amount paid (no decimals, no symbols), or null,
  "date": "DD MMM YYYY format date of transaction, or null",
  "upi_ref": "UPI transaction reference number, or null"
}`

export async function POST(req: NextRequest) {
  // Auth check
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const formData = await req.formData()
  const file = formData.get('screenshot') as File | null
  if (!file) return NextResponse.json({ error: 'No screenshot provided' }, { status: 400 })

  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)
  const base64 = buffer.toString('base64')
  const mediaType = (file.type || 'image/jpeg') as 'image/jpeg' | 'image/png' | 'image/webp'

  // Upload to Supabase Storage
  const serviceClient = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const storagePath = `uploads/${user.id}/${Date.now()}-${file.name}`
  const { error: uploadError } = await serviceClient.storage
    .from('payment-screenshots')
    .upload(storagePath, buffer, { contentType: mediaType })

  if (uploadError) {
    console.error('[extract-screenshot] storage upload error:', uploadError.message)
    return NextResponse.json({ error: 'Failed to upload screenshot' }, { status: 500 })
  }

  // Call Claude Vision via fetch
  let extracted: {
    sender_name: string | null
    phone: string | null
    amount: number | null
    date: string | null
    upi_ref: string | null
  } = { sender_name: null, phone: null, amount: null, date: null, upi_ref: null }

  try {
    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-opus-4-6',
        max_tokens: 256,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
            { type: 'text', text: EXTRACT_PROMPT },
          ],
        }],
      }),
    })

    const claudeData = await claudeRes.json()
    const text = claudeData?.content?.[0]?.text ?? ''
    extracted = JSON.parse(text)
  } catch (e) {
    console.error('[extract-screenshot] Claude Vision error:', e)
    // Return partial result — staff can still manually select student
  }

  // Try to match by phone number — return lead including enrolled_subjects
  let matched_lead = null

  if (extracted.phone) {
    const { data: leads } = await serviceClient
      .from('leads')
      .select('*')
      .eq('phone', extracted.phone)
      .eq('status', 'Enrolled')
      .limit(1)

    if (leads && leads.length > 0) {
      matched_lead = leads[0]
    }
  }

  return NextResponse.json({
    screenshot_url: storagePath,
    extracted,
    matched_lead,
  })
}
