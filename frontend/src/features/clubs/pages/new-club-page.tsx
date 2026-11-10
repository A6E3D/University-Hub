// Owner: Muhammad Abeed Hassan (A2). "Request a new club".
//
// Laid out like the event form (features/events/components/event-form.tsx) so
// the two creation screens feel the same: a coloured top strip, section
// headings, counters under the fields, a live preview of the club card on the
// right, and a coloured footer strip with Cancel + Submit.
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PlusIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { FieldError, FieldFooter, Section } from '@/components/form-parts'
import { Page } from '@/components/page'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  CLUB_CATEGORIES,
  createClubRequest,
  errorMessage,
  fieldErrors,
  httpStatus,
  listClubs,
} from '@/features/clubs/api'
import { CATEGORY_BANNER, initials } from '@/features/clubs/category'
import type { ClubCategory } from '@/features/clubs/types'
import { cn } from '@/lib/utils'
import { useProfile } from '@/providers/profile-provider'

type ExecRow = { email: string; title: string }
type Errors = Record<string, string>

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const errorRing = 'border-destructive ring-3 ring-destructive/20'

// Same limits the backend enforces (ClubRequestCreate), shown as counters.
const NAME_MAX = 80
const DESCRIPTION_MAX = 2000
const MAX_EXTRA_EXECS = 19 // 20 executives in total, including the requester

export function NewClubPage() {
  const { profile } = useProfile()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<ClubCategory | null>(null)
  const [founderTitle, setFounderTitle] = useState('Founder')
  const [execs, setExecs] = useState<ExecRow[]>([])
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submittedName, setSubmittedName] = useState<string | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  // Name of an APPROVED club that already has this name, found while typing.
  const [nameClash, setNameClash] = useState<string | null>(null)
  // Set right before we leave on purpose, so the "leave site?" prompt skips it.
  const leavingRef = useRef(false)

  const dirty =
    name.trim() !== '' ||
    description.trim() !== '' ||
    category !== null ||
    founderTitle !== 'Founder' ||
    execs.length > 0

  // Closing/reloading the tab with a half-written request asks first. Only the
  // browser-level prompt: the app's <Routes> router can't block in-app links
  // (see the same note in the event form).
  useEffect(() => {
    if (!dirty || submittedName) return
    const warn = (e: BeforeUnloadEvent) => {
      if (leavingRef.current) return
      e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, submittedName])

  // Tell the organizer BEFORE they submit that the name is taken, instead of
  // after a failed request. Debounced so it isn't one request per keystroke.
  // The backend still enforces it (409); this is only early feedback, and it
  // only sees approved clubs because the public directory only lists those.
  useEffect(() => {
    const q = name.trim()
    const timer = setTimeout(() => {
      if (q.length < 3) {
        setNameClash(null)
        return
      }
      listClubs({ q })
        .then((rows) => setNameClash(rows.find((c) => c.name.toLowerCase() === q.toLowerCase())?.name ?? null))
        .catch(() => setNameClash(null)) // a failed hint must never block the form
    }, 400)
    return () => clearTimeout(timer)
  }, [name])

  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) return prev
      const { [key]: _removed, ...rest } = prev
      void _removed
      return rest
    })

  const updateExec = (index: number, patch: Partial<ExecRow>) => {
    setExecs((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
    if ('email' in patch) clearError(`executives.${index}`)
  }

  const validate = (): Errors => {
    const next: Errors = {}
    const trimmedName = name.trim()
    if (!trimmedName) next.name = 'Give your club a name'
    else if (trimmedName.length < 3) next.name = 'Use at least 3 characters'
    else if (trimmedName.length > NAME_MAX) next.name = `Keep it under ${NAME_MAX} characters`
    else if (nameClash) next.name = 'A club with that name already exists'
    if (!description.trim()) next.description = 'Tell students what the club is about'
    else if (description.trim().length > DESCRIPTION_MAX) next.description = `Keep it under ${DESCRIPTION_MAX} characters`
    if (!category) next.category = 'Pick a category'

    const seen = new Set<string>([profile?.email.toLowerCase() ?? ''])
    execs.forEach((row, i) => {
      const email = row.email.trim().toLowerCase()
      if (!email) next[`executives.${i}`] = 'Enter an email or remove this row'
      else if (!EMAIL_RE.test(email)) next[`executives.${i}`] = 'Enter a valid email address'
      else if (seen.has(email)) next[`executives.${i}`] = 'This person is already listed'
      else seen.add(email)
    })
    return next
  }

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault()
    if (!profile || submitting) return
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) {
      toast.error('Fix the highlighted fields and try again')
      return
    }

    setSubmitting(true)
    try {
      // The requester is always an executive; the API accepts them as a
      // normal row so they can pick their own title.
      const request = await createClubRequest({
        name: name.trim(),
        description: description.trim(),
        category: category as ClubCategory,
        executives: [
          { email: profile.email, title: founderTitle.trim() },
          ...execs.map((row) => ({ email: row.email.trim(), title: row.title.trim() })),
        ],
      })
      leavingRef.current = true
      setSubmittedName(request.name)
    } catch (error) {
      const server = fieldErrors(error)
      // Executive rows are shifted by one: index 0 in the payload is the requester.
      const mapped: Errors = {}
      for (const [key, message] of Object.entries(server)) {
        const match = /^executives\.(\d+)$/.exec(key)
        if (match) {
          const row = Number(match[1]) - 1
          if (row >= 0) mapped[`executives.${row}`] = message
        } else {
          mapped[key] = message
        }
      }
      if (httpStatus(error) === 409) mapped.name = 'A club with that name already exists'
      setErrors(mapped)
      if (Object.keys(mapped).length === 0) toast.error(errorMessage(error, 'Could not submit your request. Try again.'))
      else toast.error('Fix the highlighted fields and try again')
    } finally {
      setSubmitting(false)
    }
  }

  if (submittedName) {
    return (
      <Page eyebrow="Clubs · request a new club" title="Request sent.">
        <div className="max-w-xl overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
          <div className="flex items-center justify-between border-b-2 border-foreground bg-brand-mint px-5 py-2.5 text-eyebrow text-ink">
            Request submitted
            <Badge variant="yellow">Pending approval</Badge>
          </div>
          <div className="flex flex-col gap-4 p-6">
            <h2 className="text-display text-4xl">{submittedName}</h2>
            <p className="text-muted-foreground">
              A general admin will review your request. You can follow its status, and see the reason if it’s
              turned down, on your requests page.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/clubs/requests" className={buttonVariants({ size: 'lg' })}>
                View my requests <span className="text-lg leading-none">↗</span>
              </Link>
              <Link to="/clubs" className={buttonVariants({ size: 'lg', variant: 'outline' })}>
                Back to clubs
              </Link>
            </div>
          </div>
        </div>
      </Page>
    )
  }

  const firstError = Object.values(errors)[0]
  const cancel = () => (dirty ? setConfirmDiscard(true) : navigate('/clubs'))
  const previewBanner = category ? CATEGORY_BANNER[category] : 'bg-muted'

  return (
    <Page
      eyebrow="Clubs · request a new club"
      title="Start something."
      description="Tell us about your club and who’s running it. A general admin reviews every request before it goes live."
    >
      {/* Two columns on wide screens: the form, and a live preview of how the
          club will look in the directory (same card as the clubs page). */}
      <div className="grid w-full items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="min-w-0 overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg"
        >
          <div className="flex items-center justify-between border-b-2 border-foreground bg-brand-lavender px-5 py-2.5 text-eyebrow text-ink sm:px-7">
            <span>New club request</span>
            <span>Reviewed by a general admin</span>
          </div>

          <div className="flex flex-col gap-5 p-5 sm:p-7">
            <Section tone="lavender">Basics</Section>

            <div className="flex flex-col gap-2">
              <Label htmlFor="club-name">Club name</Label>
              <Input
                id="club-name"
                value={name}
                maxLength={NAME_MAX}
                onChange={(e) => {
                  setName(e.target.value)
                  clearError('name')
                }}
                placeholder="e.g. USask Chess Club"
                aria-invalid={!!errors.name}
                aria-describedby="club-name-error"
                className={cn((errors.name || nameClash) && errorRing)}
              />
              <FieldFooter
                id="club-name-error"
                error={errors.name ?? (nameClash ? `A club called “${nameClash}” already exists` : undefined)}
                length={name.length}
                max={NAME_MAX}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label id="category-label">Category</Label>
              <ToggleGroup
                aria-labelledby="category-label"
                value={category ? [category] : []}
                onValueChange={(value: string[]) => {
                  setCategory((value[value.length - 1] as ClubCategory | undefined) ?? null)
                  clearError('category')
                }}
                className={cn('flex-wrap rounded-full', errors.category && 'p-1 ' + errorRing)}
              >
                {CLUB_CATEGORIES.map((c) => (
                  // The chosen chip takes the category's own colour, the same
                  // colour the directory and admin queue use for it.
                  <ToggleGroupItem
                    key={c}
                    value={c}
                    variant="outline"
                    className={cn(category === c && `${CATEGORY_BANNER[c]} text-ink`)}
                  >
                    {c}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <FieldFooter id="category-error" error={errors.category} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="club-description">What’s it about?</Label>
              <Textarea
                id="club-description"
                rows={5}
                value={description}
                maxLength={DESCRIPTION_MAX}
                onChange={(e) => {
                  setDescription(e.target.value)
                  clearError('description')
                }}
                placeholder="What does the club do, who is it for, and when do you meet?"
                aria-invalid={!!errors.description}
                aria-describedby="club-description-error"
                className={cn(errors.description && errorRing)}
              />
              <FieldFooter
                id="club-description-error"
                error={errors.description}
                length={description.length}
                max={DESCRIPTION_MAX}
              />
            </div>

            <Section tone="mint">Founding executives</Section>

            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Add the other founders by the email they signed up with — they need a University Hub account first.
                Every executive can manage the club’s events once it’s approved.
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_12rem_2.5rem]">
                <Input value={profile?.email ?? ''} disabled aria-label="Your email" />
                <Input
                  value={founderTitle}
                  maxLength={60}
                  onChange={(e) => setFounderTitle(e.target.value)}
                  placeholder="Your title"
                  aria-label="Your title"
                />
                <Badge variant="lavender" className="h-10 self-center justify-self-start sm:justify-self-center">
                  You
                </Badge>
              </div>

              {execs.map((row, i) => (
                <div key={i} className="flex flex-col gap-1">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_12rem_2.5rem]">
                    <Input
                      type="email"
                      value={row.email}
                      onChange={(e) => updateExec(i, { email: e.target.value })}
                      placeholder="teammate@usask.ca"
                      aria-label={`Executive ${i + 2} email`}
                      aria-invalid={!!errors[`executives.${i}`]}
                      className={cn(errors[`executives.${i}`] && errorRing)}
                    />
                    <Input
                      value={row.title}
                      maxLength={60}
                      onChange={(e) => updateExec(i, { title: e.target.value })}
                      placeholder="Title (e.g. Treasurer)"
                      aria-label={`Executive ${i + 2} title`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Remove executive ${i + 2}`}
                      onClick={() => {
                        setExecs((rows) => rows.filter((_, j) => j !== i))
                        setErrors((prev) => {
                          const next: Errors = {}
                          for (const [key, message] of Object.entries(prev)) {
                            const m = /^executives\.(\d+)$/.exec(key)
                            if (!m) next[key] = message
                            else if (Number(m[1]) < i) next[key] = message
                            else if (Number(m[1]) > i) next[`executives.${Number(m[1]) - 1}`] = message
                          }
                          return next
                        })
                      }}
                    >
                      <XIcon />
                    </Button>
                  </div>
                  <FieldError id={`exec-${i}-error`} message={errors[`executives.${i}`]} />
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                className="w-fit"
                disabled={execs.length >= MAX_EXTRA_EXECS}
                onClick={() => setExecs((rows) => [...rows, { email: '', title: '' }])}
              >
                <PlusIcon /> Add an executive
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t-2 border-foreground bg-brand-lavender p-4 text-ink sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <p role={firstError ? 'alert' : undefined} className="text-eyebrow">
              {firstError ? `⚠ ${firstError}` : 'Goes live in the directory once a general admin approves it'}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="ghost" size="lg" disabled={submitting} onClick={cancel}>
                Cancel
              </Button>
              <Button type="submit" size="lg" disabled={submitting || !profile}>
                {submitting ? 'Submitting...' : 'Submit for approval'} <span className="text-lg leading-none">↗</span>
              </Button>
            </div>
          </div>
        </form>

        <aside className="flex flex-col gap-6 xl:sticky xl:top-20" aria-label="Preview">
          {/* Live preview: the same card the clubs directory shows, filled in as you type. */}
          <div className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg">
            <div className="flex items-center justify-between border-b-2 border-foreground bg-brand-yellow px-4 py-2.5 text-eyebrow text-ink">
              Live preview
              <Badge variant="default">Pending</Badge>
            </div>
            <div className="p-4">
              <div className="overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard">
                <div
                  className={cn(
                    'flex h-20 items-center justify-between gap-3 border-b-2 border-foreground px-4 text-ink',
                    previewBanner,
                  )}
                >
                  <span aria-hidden="true" className="text-display text-4xl leading-none">
                    {initials(name) || '?'}
                  </span>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant="default">{category ?? 'Category'}</Badge>
                    <span className="font-mono text-xs uppercase">
                      {execs.length + 1} {execs.length === 0 ? 'member' : 'members'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 p-4">
                  <h2 className="text-lg font-semibold break-words">{name.trim() || 'Your club name'}</h2>
                  <p className="line-clamp-3 text-sm text-muted-foreground">
                    {description.trim() || 'What your club does will show up here.'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <ol className="flex flex-col gap-3 rounded-xl border-2 border-foreground bg-card p-4 shadow-hard-lg">
            <li className="text-eyebrow">What happens next</li>
            {[
              ['1', 'You submit the request', 'bg-brand-yellow'],
              ['2', 'A general admin reviews it', 'bg-brand-yellow'],
              ['3', 'Approved: it appears in the directory and you can create events', 'bg-brand-mint'],
            ].map(([n, text, tone]) => (
              <li key={n} className="flex items-start gap-3 text-sm">
                <span
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full border-2 border-foreground font-mono text-xs text-ink',
                    tone,
                  )}
                >
                  {n}
                </span>
                {text}
              </li>
            ))}
            <li className="text-sm text-muted-foreground">
              If it’s turned down you’ll see the reason on your requests page and can fix it and resubmit.
            </li>
          </ol>
        </aside>
      </div>

      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard this request?</AlertDialogTitle>
            <AlertDialogDescription>What you typed hasn’t been submitted. Leaving now throws it away.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                leavingRef.current = true
                navigate('/clubs')
              }}
            >
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  )
}
