// Owner: Muhammad Abeed Hassan (A3).
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { errorMessage, searchUsers, setClubAdmin } from '@/features/clubs/api'
import type { AdminUser } from '@/features/clubs/types'
import { useProfile } from '@/providers/profile-provider'

export function UsersTab() {
  const { profile } = useProfile()
  const [searchParams] = useSearchParams()
  // `?tab=users&q=` lets the clubs tab deep-link to a user.
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
  const [debounced, setDebounced] = useState(search.trim())
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<Set<string>>(new Set())

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250)
    return () => clearTimeout(timer)
  }, [search])

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    searchUsers(debounced)
      .then((rows) => {
        if (cancelled) return
        setUsers(rows)
        setError(null)
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e, 'Could not load users.'))
      })
    return () => {
      cancelled = true
    }
  }, [debounced, reloadKey])

  const patchLocal = (id: string, patch: Partial<AdminUser>) =>
    setUsers((rows) => rows?.map((u) => (u.id === id ? { ...u, ...patch } : u)) ?? null)

  const toggle = async (user: AdminUser, next: boolean) => {
    patchLocal(user.id, { is_club_admin: next }) // optimistic
    setPending((s) => new Set(s).add(user.id))
    try {
      const saved = await setClubAdmin(user.id, next)
      patchLocal(user.id, saved)
      toast.success(`${user.full_name} is ${next ? 'now' : 'no longer'} a club admin`, {
        description:
          next && user.executive_of.length === 0
            ? 'They can manage events once they’re an executive of an approved club.'
            : undefined,
      })
    } catch (e) {
      patchLocal(user.id, { is_club_admin: !next }) // roll back
      toast.error(errorMessage(e, 'Could not update that user.'))
    } finally {
      setPending((s) => {
        const copy = new Set(s)
        copy.delete(user.id)
        return copy
      })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name or email"
        aria-label="Search users"
        className="max-w-md"
      />

      {error ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-foreground bg-card p-6 shadow-hard-lg">
          <p role="alert" className="text-eyebrow text-destructive">
            {error}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setError(null)
              setUsers(null)
              setReloadKey((k) => k + 1)
            }}
          >
            Try again
          </Button>
        </div>
      ) : users === null ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border-2 border-dashed border-foreground p-8">
          <div className="text-display text-3xl">No users found</div>
          <p className="text-muted-foreground">
            {debounced ? `Nobody matches “${debounced}”.` : 'Nobody has signed up yet.'}
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="hidden sm:table-cell">Email</TableHead>
              <TableHead className="hidden md:table-cell">Executive of</TableHead>
              <TableHead className="text-right">Club admin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => {
              const isSelf = u.id === profile?.id
              const control = (
                <Switch
                  checked={u.is_club_admin}
                  disabled={isSelf || pending.has(u.id)}
                  onCheckedChange={(checked) => void toggle(u, checked)}
                  aria-label={`Club admin access for ${u.full_name}`}
                />
              )
              return (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">
                    <div className="flex flex-wrap items-center gap-2">
                      {u.full_name}
                      {u.role === 'admin' && <Badge variant="pink">Admin</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground sm:hidden">{u.email}</div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{u.email}</TableCell>
                  <TableCell className="hidden md:table-cell">
                    {u.executive_of.length === 0 ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {u.executive_of.map((name) => (
                          <Badge key={name} variant="lavender">
                            {name}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {isSelf ? (
                      <Tooltip>
                        <TooltipTrigger render={<span className="inline-flex" />}>{control}</TooltipTrigger>
                        <TooltipContent>You can’t change your own access</TooltipContent>
                      </Tooltip>
                    ) : (
                      control
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
