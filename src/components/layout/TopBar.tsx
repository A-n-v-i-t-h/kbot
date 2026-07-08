'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useSession } from '@/hooks/useSession'

interface TopBarProps {
  title: string
  showBack?: boolean
}

export default function TopBar({ title, showBack = false }: TopBarProps) {
  const router = useRouter()
  const { user } = useSession()

  // Strip the @kbot.local suffix so the UI shows the username, not a fake email
  const username = user?.email?.replace('@kbot.local', '') ?? ''
  const initials = username.slice(0, 2).toUpperCase() || '??'

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between">
      <div className="flex items-center gap-3">
        {showBack ? (
          <button
            onClick={() => router.back()}
            className="text-slate-600 hover:text-slate-900 p-1 -ml-1"
            aria-label="Go back"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        ) : (
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-violet-600">
            <span className="text-white text-xs font-bold">K</span>
          </div>
        )}
        <h1 className="text-base font-semibold text-slate-900">{title}</h1>
      </div>

      <button
        onClick={handleLogout}
        className="flex items-center justify-center w-8 h-8 rounded-full bg-violet-100 text-violet-700 text-xs font-bold hover:bg-violet-200 transition-colors"
        title={`Signed in as ${username}\nTap to sign out`}
      >
        {initials}
      </button>
    </header>
  )
}
