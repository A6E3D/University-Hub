import axios from 'axios'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import httpClient from '@/http-client'
import { useAuth } from '@/providers/auth-provider'
import type { UserProfile } from '@/types/user'

type ProfileProviderState = {
  profile: UserProfile | null
  loading: boolean
  /** Signed in with Supabase but no `users` row yet (GET /users/me -> 404),
   * or a profile that hasn't finished the setup wizard. */
  needsOnboarding: boolean
  error: string | null
  refresh: () => Promise<void>
  isAdmin: boolean
  isClubAdmin: boolean
}

const initialState: ProfileProviderState = {
  profile: null,
  loading: true,
  needsOnboarding: false,
  error: null,
  refresh: async () => {},
  isAdmin: false,
  isClubAdmin: false,
}

const ProfileProviderContext = createContext<ProfileProviderState>(initialState)

// What we last loaded, and for which Supabase user - so a sign-out or account
// switch is detected by comparing ids instead of resetting state in an effect.
type Loaded = {
  userId: string
  profile: UserProfile | null
  needsOnboarding: boolean
  error: string | null
}

async function fetchProfile(userId: string): Promise<Loaded> {
  try {
    const res = await httpClient.get<UserProfile>('/users/me')
    return { userId, profile: res.data, needsOnboarding: res.data.onboarded_at === null, error: null }
  } catch (err: unknown) {
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      return { userId, profile: null, needsOnboarding: true, error: null }
    }
    return { userId, profile: null, needsOnboarding: false, error: 'Could not load your profile.' }
  }
}

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    if (!userId) return

    let cancelled = false
    void fetchProfile(userId).then((result) => {
      if (!cancelled) setLoaded(result)
    })

    return () => {
      cancelled = true
    }
  }, [userId])

  const refresh = useCallback(async () => {
    if (!userId) return
    setLoaded(await fetchProfile(userId))
  }, [userId])

  const current = userId && loaded?.userId === userId ? loaded : null
  const profile = current?.profile ?? null

  const value: ProfileProviderState = {
    profile,
    loading: authLoading || (userId !== null && current === null),
    needsOnboarding: current?.needsOnboarding ?? false,
    error: current?.error ?? null,
    refresh,
    isAdmin: profile?.role === 'admin',
    // Admins, and executives of an approved club, can manage events and pins.
    isClubAdmin: profile?.role === 'admin' || profile?.manages_clubs === true,
  }

  return (
    <ProfileProviderContext.Provider value={value}>
      {children}
    </ProfileProviderContext.Provider>
  )
}

export const useProfile = () => {
  const context = useContext(ProfileProviderContext)

  if (context === undefined)
    throw new Error('useProfile must be used within a ProfileProvider')

  return context
}
