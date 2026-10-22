// Owner: Muhammad Abeed Hassan (A2).
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ComingSoon } from '@/components/coming-soon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function ClubsPage() {
  const navigate = useNavigate()
  const [clubId, setClubId] = useState('')
  const [error, setError] = useState('')

  const openPortfolio = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!/^\d+$/.test(clubId.trim())) {
      setError('Enter a valid club ID using positive whole numbers only.')
      return
    }

    const id = Number(clubId)
    if (!Number.isSafeInteger(id) || id <= 0) {
      setError('Enter a valid club ID using positive whole numbers only.')
      return
    }

    setError('')
    navigate(`/clubs/${id}`)
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-7 sm:px-6">
      <ComingSoon title="Clubs" owner="Muhammad Abeed Hassan" prompt="A2" />
      <section className="rounded-xl border-2 border-foreground bg-card p-5 shadow-hard-lg">
        <h2 className="text-display text-2xl">Open a club portfolio.</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter a club ID to view its executives, members, and events.
        </p>
        <form
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={openPortfolio}
        >
          <div className="flex-1">
            <Label htmlFor="portfolio-club-id">Club ID</Label>
            <Input
              id="portfolio-club-id"
              type="number"
              min="1"
              step="1"
              value={clubId}
              onChange={(event) => {
                setClubId(event.target.value)
                setError('')
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'portfolio-club-id-error' : undefined}
              placeholder="e.g. 1"
            />
            {error && (
              <p
                id="portfolio-club-id-error"
                role="alert"
                className="mt-1 text-sm text-destructive"
              >
                {error}
              </p>
            )}
          </div>
          <Button type="submit">
            View portfolio <span aria-hidden="true">↗</span>
          </Button>
        </form>
      </section>
    </div>
  )
}
