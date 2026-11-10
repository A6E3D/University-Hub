import { createElement } from 'react'
import {
  Atom,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  Cog,
  Dumbbell,
  FlaskConical,
  HeartPulse,
  LibraryBig,
  MapPin,
  Mountain,
  Palette,
  Scale,
  Sprout,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const BUILDING_ICONS: [string, LucideIcon][] = [
  ['arts', Palette],
  ['thorvaldson', FlaskConical],
  ['engineering', Cog],
  ['murray library', LibraryBig],
  ['place riel', Utensils],
  ['education', BookOpen],
  ['agriculture', Sprout],
  ['physics', Atom],
  ['health sciences', HeartPulse],
  ['geology', Mountain],
  ['physical activity complex', Dumbbell],
  ['college of law', Scale],
  ['edwards school of business', BriefcaseBusiness],
]

function iconForBuilding(name: string | null | undefined): LucideIcon {
  const normalized = name?.trim().toLowerCase()
  return BUILDING_ICONS.find(([building]) => normalized?.includes(building))?.[1] ?? Building2
}

type BuildingLabelProps = {
  name?: string | null
  fallback?: string | null
  className?: string
}

export function BuildingLabel({ name, fallback, className }: BuildingLabelProps) {
  const label = name?.trim() || fallback?.trim()
  if (!label) return null

  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      {createElement(name?.trim() ? iconForBuilding(name) : MapPin, {
        'aria-hidden': true,
        className: 'size-4 shrink-0',
      })}
      <span className="truncate">{label}</span>
    </span>
  )
}
