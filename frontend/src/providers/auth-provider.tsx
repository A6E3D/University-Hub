import type { Session, User } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type AuthProviderState = {
  session: Session | null
  user: User | null
  loading: boolean
  signInWithGoogle: () => Promise<void>
  /** Local Docker stack only (VITE_LOCAL_AUTH): returns an error message, or null on success. */
  signInWithPassword: (email: string, password: string, createAccount: boolean) => Promise<string | null>
  signOut: () => Promise<void>
}

const initialState: AuthProviderState = {
  session: null,
  user: null,
  loading: true,
  signInWithGoogle: async () => {},
  signInWithPassword: async () => null,
  signOut: async () => {},
}

const AuthProviderContext = createContext<AuthProviderState>(initialState)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (import.meta.env.DEV) console.log('[auth] getSession() ->', {
        hasSession: !!data.session,
        userId: data.session?.user.id,
        error,
      })
      // getSession() only reads browser storage, so a session can outlive its
      // account (deleted in the Supabase dashboard, database reset). Ask the
      // auth server once; if it says the user is gone, drop the stale session
      // instead of sending a ghost to onboarding. Network errors keep it.
      if (data.session) {
        const { error: userError } = await supabase.auth.getUser()
        if (userError && [401, 403, 404].includes(userError.status ?? 0)) {
          if (import.meta.env.DEV) console.log('[auth] stored session belongs to a deleted user - signing out', userError)
          await supabase.auth.signOut({ scope: 'local' })
          setSession(null)
          setLoading(false)
          return
        }
      }
      setSession(data.session)
      setLoading(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (import.meta.env.DEV) console.log('[auth] onAuthStateChange ->', {
          event,
          hasSession: !!session,
          userId: session?.user.id,
        })
        // The initial session is handled (and checked) by getSession() above;
        // taking it here too would let a stale one through for a moment.
        if (event === 'INITIAL_SESSION') return
        setSession(session)
        setLoading(false)
      },
    )

    return () => subscription.subscription.unsubscribe()
  }, [])

  const value: AuthProviderState = {
    session,
    user: session?.user ?? null,
    loading,
    signInWithGoogle: async () => {
      // Every sign-in picks an account: forget any saved session first (this
      // browser only), and `prompt: 'select_account'` makes Google show its
      // account picker instead of reusing the account it last saw.
      await supabase.auth.signOut({ scope: 'local' })
      await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/dashboard`,
          queryParams: { prompt: 'select_account' },
        },
      })
    },
    // The local stack has no Google, so it signs in with email + password
    // (accounts are auto-confirmed there). Not shown on the hosted site.
    signInWithPassword: async (email, password, createAccount) => {
      await supabase.auth.signOut({ scope: 'local' })
      const { error } = createAccount
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password })
      return error ? error.message : null
    },
    signOut: async () => {
      await supabase.auth.signOut()
    },
  }

  return (
    <AuthProviderContext.Provider value={value}>
      {children}
    </AuthProviderContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthProviderContext)

  if (context === undefined)
    throw new Error('useAuth must be used within an AuthProvider')

  return context
}
