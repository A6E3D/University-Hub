// Owner: Muhammad Abeed Hassan (A3).
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { errorMessage, searchUsers } from '@/features/clubs/api'
import type { AdminUser } from '@/features/clubs/types'

// GET /admin/users returns at most this many rows (routers/admin_users.py).
// When a page is full, say so instead of silently hiding the rest (inspection L7).
const USER_SEARCH_LIMIT = 50

export function UsersTab() {
  const [searchParams] = useSearchParams()
  // `?tab=users&q=` lets the clubs tab deep-link to a user.
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
  const [debounced, setDebounced] = useState(search.trim())
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [error, setError] = useState<string | null>(null)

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
        <>
          {users.length >= USER_SEARCH_LIMIT && (
            <p className="text-eyebrow text-muted-foreground">
              Showing the first {USER_SEARCH_LIMIT} users. Search by name or email to find someone else.
            </p>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden sm:table-cell">Email</TableHead>
                <TableHead className="hidden md:table-cell">Executive of</TableHead>
                <TableHead className="text-right">Role</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">
                    {u.full_name}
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
                    <Badge variant={u.role === 'admin' ? 'pink' : 'default'}>
                      {u.role === 'admin' ? 'Admin' : 'Student'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </div>
  )
}
