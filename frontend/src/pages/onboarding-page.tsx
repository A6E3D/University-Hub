// Owner: Mir Shabab Hasnat (P0 shared page). The setup wizard after first
// sign-in: who you are, who you are on campus, what you're into. New accounts
// finish with POST /users/me; profiles made before the wizard existed (or
// that never finished it) are pre-filled and finish with PATCH /users/me.
import { type FormEvent, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { PublicLayout } from '@/components/public-layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { apiErrorMessage } from '@/features/events/format'
import httpClient from '@/http-client'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useProfile } from '@/providers/profile-provider'
import {
  INTERESTS,
  type CampusRole,
  type Interest,
  type ProfileFields,
  type UserProfile,
  type YearOfStudy,
} from '@/types/user'

const PRONOUNS = ['she/her', 'he/him', 'they/them']

const ROLES: { value: CampusRole; label: string; hint: string }[] = [
  { value: 'student', label: 'Student', hint: 'Undergrad or grad' },
  { value: 'staff', label: 'Staff', hint: 'Working on campus' },
  { value: 'faculty', label: 'Faculty', hint: 'Teaching or research' },
  { value: 'other', label: 'Other', hint: 'Visitor, alumni…' },
]

const YEARS: { value: YearOfStudy; label: string }[] = [
  { value: '1', label: '1st' },
  { value: '2', label: '2nd' },
  { value: '3', label: '3rd' },
  { value: '4', label: '4th' },
  { value: '5+', label: '5th+' },
  { value: 'grad', label: 'Grad' },
]

const STEPS = [
  { eyebrow: 'Step 1 of 3 · You', title: 'What should we call you?' },
  { eyebrow: 'Step 2 of 3 · Campus', title: 'Who are you on campus?' },
  { eyebrow: 'Step 3 of 3 · Interests', title: "What are you into?" },
]

/** A pill that toggles; `pressed` drives the ink fill. */
function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'rounded-full border-2 border-foreground px-3.5 py-1.5 text-sm font-medium',
        pressed ? 'bg-foreground text-background' : 'bg-card hover:bg-accent',
      )}
    >
      {children}
    </button>
  )
}

function initialFields(profile: UserProfile | null): ProfileFields {
  return {
    full_name: profile?.full_name ?? '',
    pronouns: profile?.pronouns ?? null,
    campus_role: profile?.campus_role ?? null,
    program: profile?.program ?? null,
    year_of_study: profile?.year_of_study ?? null,
    interests: profile?.interests ?? [],
  }
}

export function OnboardingPage() {
  const { profile, loading, refresh } = useProfile()
  // Wait for the profile, so an existing one pre-fills the wizard (and is
  // PATCHed rather than POSTed again).
  if (loading) return null
  if (profile?.onboarded_at) return <Navigate to="/dashboard" replace />
  return <Wizard profile={profile} refresh={refresh} />
}

function Wizard({ profile, refresh }: { profile: UserProfile | null; refresh: () => Promise<void> }) {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const switchAccount = () => {
    // Navigate first: clearing the session first would trigger
    // ProtectedRoute's own redirect to /sign-in (see CLAUDE.md).
    navigate('/', { replace: true })
    void signOut()
  }
  const [fields, setFields] = useState<ProfileFields>(() => initialFields(profile))
  const [step, setStep] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // "Custom" pronouns: whatever isn't one of the presets.
  const [customPronouns, setCustomPronouns] = useState(
    () => !!profile?.pronouns && !PRONOUNS.includes(profile.pronouns),
  )

  const set = (patch: Partial<ProfileFields>) => setFields((f) => ({ ...f, ...patch }))
  const toggleInterest = (interest: Interest) =>
    set({
      interests: fields.interests.includes(interest)
        ? fields.interests.filter((i) => i !== interest)
        : [...fields.interests, interest],
    })

  const isStudent = fields.campus_role === 'student'
  const last = step === STEPS.length - 1

  const finish = async () => {
    setSubmitting(true)
    setError(null)
    const body: ProfileFields = {
      ...fields,
      full_name: fields.full_name.trim(),
      year_of_study: isStudent ? fields.year_of_study : null,
    }
    try {
      if (profile) await httpClient.patch('/users/me', body)
      else await httpClient.post('/users/me', body)
      await refresh()
      navigate('/dashboard', { replace: true })
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not save your profile. Please try again.'))
      setSubmitting(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (step === 0 && !fields.full_name.trim()) return
    if (last) void finish()
    else setStep((s) => s + 1)
  }

  return (
    <PublicLayout>
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-lg overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg"
        >
          <div className="flex items-center justify-between gap-3 border-b-2 border-foreground bg-brand-pink px-5 py-2.5 text-ink">
            <span className="text-eyebrow">{STEPS[step]!.eyebrow}</span>
            {/* Progress: one segment per step. */}
            <span className="flex gap-1" aria-hidden>
              {STEPS.map((_, i) => (
                <span
                  key={i}
                  className={cn('h-2 w-6 rounded-full border-[1.5px] border-ink', i <= step ? 'bg-ink' : 'bg-cream')}
                />
              ))}
            </span>
          </div>

          <div className="flex flex-col gap-5 p-6">
            <h1 className="text-display text-[44px] leading-[.95]">{STEPS[step]!.title}</h1>

            {step === 0 && (
              <>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="full-name">Full name</Label>
                  <Input
                    id="full-name"
                    required
                    maxLength={100}
                    value={fields.full_name}
                    onChange={(e) => set({ full_name: e.target.value })}
                    placeholder="e.g. Hal Jordan"
                    autoFocus
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">
                    Pronouns <span className="text-muted-foreground">(optional)</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PRONOUNS.map((p) => (
                      <Chip
                        key={p}
                        pressed={!customPronouns && fields.pronouns === p}
                        onClick={() => {
                          setCustomPronouns(false)
                          set({ pronouns: fields.pronouns === p ? null : p })
                        }}
                      >
                        {p}
                      </Chip>
                    ))}
                    <Chip
                      pressed={customPronouns}
                      onClick={() => {
                        setCustomPronouns(!customPronouns)
                        set({ pronouns: null })
                      }}
                    >
                      Something else
                    </Chip>
                  </div>
                  {customPronouns && (
                    <Input
                      aria-label="Your pronouns"
                      maxLength={40}
                      value={fields.pronouns ?? ''}
                      onChange={(e) => set({ pronouns: e.target.value })}
                      placeholder="e.g. xe/xem"
                      autoFocus
                    />
                  )}
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {ROLES.map((r) => {
                    const on = fields.campus_role === r.value
                    return (
                      <button
                        key={r.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set({ campus_role: on ? null : r.value })}
                        className={cn(
                          'flex flex-col items-start rounded-lg border-2 border-foreground px-4 py-3 text-left',
                          on ? 'bg-brand-yellow text-ink shadow-hard' : 'bg-card hover:bg-accent',
                        )}
                      >
                        <span className="text-display text-2xl">{r.label}</span>
                        <span className={cn('text-[13px]', on ? 'text-ink' : 'text-muted-foreground')}>{r.hint}</span>
                      </button>
                    )
                  })}
                </div>

                {fields.campus_role && fields.campus_role !== 'other' && (
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="program">
                      {isStudent ? 'Program or major' : 'Department'}{' '}
                      <span className="text-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      id="program"
                      maxLength={100}
                      value={fields.program ?? ''}
                      onChange={(e) => set({ program: e.target.value })}
                      placeholder={isStudent ? 'e.g. Computer Science' : 'e.g. Facilities Management'}
                    />
                  </div>
                )}

                {isStudent && (
                  <div className="flex flex-col gap-2">
                    <span className="text-sm font-medium">
                      Year <span className="text-muted-foreground">(optional)</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {YEARS.map((y) => (
                        <Chip
                          key={y.value}
                          pressed={fields.year_of_study === y.value}
                          onClick={() => set({ year_of_study: fields.year_of_study === y.value ? null : y.value })}
                        >
                          {y.label}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-2">
                <p className="text-[15px] text-muted-foreground">
                  Pick a few - we'll use them to surface clubs and events you'll like. You can skip this.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {INTERESTS.map((interest) => (
                    <Chip
                      key={interest}
                      pressed={fields.interests.includes(interest)}
                      onClick={() => toggleInterest(interest)}
                    >
                      {interest}
                    </Chip>
                  ))}
                </div>
              </div>
            )}

            {error && <p className="text-eyebrow text-destructive">{error}</p>}

            <div className="flex items-center gap-2">
              {step > 0 && (
                <Button type="button" variant="outline" size="lg" disabled={submitting} onClick={() => setStep((s) => s - 1)}>
                  Back
                </Button>
              )}
              <Button
                type="submit"
                size="lg"
                className="flex-1 justify-between"
                disabled={submitting || (step === 0 && !fields.full_name.trim())}
              >
                {submitting ? 'Saving...' : last ? 'Finish' : 'Continue'} <span className="text-lg leading-none">↗</span>
              </Button>
            </div>

            <p className="border-t border-line pt-3 text-[13px] text-muted-foreground">
              Signed in as {user?.email ?? 'your Google account'}.{' '}
              <button type="button" onClick={switchAccount} className="font-medium text-foreground underline">
                Not you? Sign out
              </button>
            </p>
          </div>
        </form>
      </div>
    </PublicLayout>
  )
}
