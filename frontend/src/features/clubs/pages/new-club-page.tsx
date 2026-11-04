// Owner: Muhammad Abeed Hassan (A2).
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { PlusIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Page } from '@/components/page'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CLUB_CATEGORIES, createClubRequest, errorMessage, fieldErrors, httpStatus } from '@/features/clubs/api'
import type { ClubCategory } from '@/features/clubs/types'
import { cn } from '@/lib/utils'
import { useProfile } from '@/providers/profile-provider'

type ExecRow = { email: string; title: string }
type Errors = Record<string, string>

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const errorRing = 'border-destructive ring-3 ring-destructive/20'

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="text-eyebrow text-destructive">
      {message}
    </p>
  )
}

export function NewClubPage() {
  const { profile } = useProfile()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<ClubCategory | null>(null)
  const [founderTitle, setFounderTitle] = useState('Founder')
  const [execs, setExecs] = useState<ExecRow[]>([])
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submittedName, setSubmittedName] = useState<string | null>(null)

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
    else if (trimmedName.length > 80) next.name = 'Keep it under 80 characters'
    if (!description.trim()) next.description = 'Tell students what the club is about'
    else if (description.trim().length > 2000) next.description = 'Keep it under 2000 characters'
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

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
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

  return (
    <Page
      eyebrow="Clubs · request a new club"
      title="Start something."
      description="Tell us about your club and who’s running it. A general admin reviews every request before it goes live."
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-3xl overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg"
      >
        <div className="flex flex-col gap-6 p-5 sm:p-7">
          <div className="flex flex-col gap-2">
            <Label htmlFor="club-name">Club name</Label>
            <Input
              id="club-name"
              value={name}
              maxLength={80}
              onChange={(e) => {
                setName(e.target.value)
                clearError('name')
              }}
              placeholder="e.g. USask Chess Club"
              aria-invalid={!!errors.name}
              aria-describedby="club-name-error"
              className={cn(errors.name && errorRing)}
            />
            <FieldError id="club-name-error" message={errors.name} />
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
                <ToggleGroupItem key={c} value={c} variant="outline">
                  {c}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <FieldError id="category-error" message={errors.category} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="club-description">What’s it about?</Label>
            <Textarea
              id="club-description"
              rows={5}
              value={description}
              maxLength={2000}
              onChange={(e) => {
                setDescription(e.target.value)
                clearError('description')
              }}
              placeholder="What does the club do, who is it for, and when do you meet?"
              aria-invalid={!!errors.description}
              aria-describedby="club-description-error"
              className={cn(errors.description && errorRing)}
            />
            <FieldError id="club-description-error" message={errors.description} />
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <Label>Founding executives</Label>
              <p className="mt-1 text-sm text-muted-foreground">
                Add the other founders by the email they signed up with — they need a University Hub account
                first.
              </p>
            </div>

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
              disabled={execs.length >= 19}
              onClick={() => setExecs((rows) => [...rows, { email: '', title: '' }])}
            >
              <PlusIcon /> Add an executive
            </Button>
          </div>
        </div>

        <div className="border-t-2 border-foreground bg-brand-lavender p-4 sm:px-7">
          <Button type="submit" size="lg" className="w-full justify-between" disabled={submitting || !profile}>
            {submitting ? 'Submitting...' : 'Submit for approval'} <span className="text-lg leading-none">↗</span>
          </Button>
        </div>
      </form>
    </Page>
  )
}
