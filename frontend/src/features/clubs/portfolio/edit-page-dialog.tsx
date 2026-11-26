// Owner: Muhammad Abeed Hassan. The "Edit page" window, modelled on
// Facebook's "Edit profile" (Abeed's decision, replacing the earlier
// whole-page edit mode):
//
//   Overview  ─ Logo ........ [Edit] ─┐
//             ─ Cover photo . [Edit] ─┼─► switches THIS window to that editor
//             ─ [Edit your About info]┘   (back arrow returns to the overview)
//
// The page's own shortcuts (camera on the logo, "Edit cover photo", the pencil
// on About us) open the same window straight on the matching editor, so
// there is exactly one place where each thing is edited.
import { useCallback, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AboutForm } from '@/features/clubs/portfolio/about-form'
import { ClubCover, ClubLogo } from '@/features/clubs/portfolio/cover'
import { DiscardDialog } from '@/features/clubs/portfolio/discard-dialog'
import { ImageForm } from '@/features/clubs/portfolio/image-form'
import type { ClubPortfolioWithMembership } from '@/features/clubs/portfolio/types'
import { useUnsavedWarning } from '@/features/clubs/portfolio/use-unsaved-warning'

export type EditView = 'overview' | 'logo' | 'cover' | 'about'

const TITLES: Record<EditView, string> = {
  overview: 'Edit page',
  logo: 'Logo',
  cover: 'Cover photo',
  about: 'About info',
}

export function EditPageDialog({
  club,
  startView,
  onClose,
  onSaved,
}: {
  club: ClubPortfolioWithMembership
  startView: EditView
  onClose: () => void
  onSaved: (club: ClubPortfolioWithMembership) => void
}) {
  const [view, setView] = useState<EditView>(startView)
  const [dirty, setDirty] = useState(false)
  // An action (close, or go back) waiting for "Discard your changes?".
  const [pending, setPending] = useState<(() => void) | null>(null)
  useUnsavedWarning(dirty)

  // Stable so the forms' "report dirty" effects don't re-run every render.
  const onDirtyChange = useCallback((next: boolean) => setDirty(next), [])

  /** Runs `action` now, or after confirming if there are unsaved edits. */
  const guard = (action: () => void) => (dirty ? setPending(() => action) : action())
  const leaveEditor = () => {
    setDirty(false)
    // Opened straight from a shortcut on the page: close, back to the page.
    // Opened from the overview: return to the overview, like Facebook.
    if (startView === 'overview') setView('overview')
    else onClose()
  }
  const saved = (next: ClubPortfolioWithMembership) => {
    onSaved(next)
    leaveEditor()
  }

  const formProps = { club, onDirtyChange, onSaved: saved, onCancel: () => guard(leaveEditor) }

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && guard(onClose)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader className="flex-row items-center gap-2">
            {view !== 'overview' && startView === 'overview' && (
              <Button variant="ghost" size="icon-sm" aria-label="Back to Edit page" onClick={() => guard(leaveEditor)}>
                <ArrowLeft aria-hidden="true" />
              </Button>
            )}
            <DialogTitle className="text-display text-3xl">{TITLES[view]}</DialogTitle>
            <DialogDescription className="sr-only">Edit how {club.name} appears to students.</DialogDescription>
          </DialogHeader>

          {view === 'overview' && <Overview club={club} onOpen={setView} />}
          {/* key: each visit starts fresh from the saved values. */}
          {(view === 'logo' || view === 'cover') && <ImageForm key={view} kind={view} {...formProps} />}
          {view === 'about' && <AboutForm key="about" {...formProps} />}
        </DialogContent>
      </Dialog>

      <DiscardDialog
        open={pending !== null}
        onKeepEditing={() => setPending(null)}
        onDiscard={() => {
          const action = pending
          setPending(null)
          setDirty(false)
          action?.()
        }}
      />
    </>
  )
}

/** The landing view: what each part looks like now, with an Edit link each. */
function Overview({ club, onOpen }: { club: ClubPortfolioWithMembership; onOpen: (view: EditView) => void }) {
  const row = 'flex items-center justify-between gap-3'
  const heading = 'text-display text-2xl'

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div className={row}>
          <h3 className={heading}>Logo</h3>
          <Button variant="link" onClick={() => onOpen('logo')}>
            Edit
          </Button>
        </div>
        <ClubLogo club={club} className="size-32 self-center text-5xl" />
      </section>

      <section className="flex flex-col gap-3">
        <div className={row}>
          <h3 className={heading}>Cover photo</h3>
          <Button variant="link" onClick={() => onOpen('cover')}>
            Edit
          </Button>
        </div>
        <ClubCover club={club} className="h-36 rounded-lg border-2 border-foreground" />
      </section>

      <section className="flex flex-col gap-3">
        <div className={row}>
          <h3 className={heading}>About info</h3>
        </div>
        <p className="line-clamp-3 text-sm text-muted-foreground">{club.about ?? club.description}</p>
        <Button variant="secondary" className="w-full" onClick={() => onOpen('about')}>
          Edit your About info
        </Button>
      </section>
    </div>
  )
}
