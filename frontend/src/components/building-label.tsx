import { createElement } from 'react'
import {
  MapPin,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { BUILDING_ICONS_BY_CODE, Building2Icon } from '@/lib/building-icons'

type BuildingLabelProps = {
  name?: string | null
  code?: string | null
  fallback?: string | null
  className?: string
}

export function BuildingLabel({ name, code, fallback, className }: BuildingLabelProps) {
  const label = name?.trim() || fallback?.trim()
  if (!label) return null
  const Icon = (code && BUILDING_ICONS_BY_CODE[code]) || (name?.trim() ? Building2Icon : MapPin)

  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      {createElement(Icon, {
        'aria-hidden': true,
        className: 'size-4 shrink-0',
      })}
      <span className="truncate">{label}</span>
    </span>
  )
}
