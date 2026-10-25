// Owner: Mir Shabab Hasnat (S2). Heat map filter form, used in the desktop
// sidebar and the mobile Sheet. Edits are a draft until Apply; remount it
// (via `key`) to reset the draft when the applied filters change.
import { format } from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { useState } from 'react'
import type { DateRange as DayRange } from 'react-day-picker'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { type DateRange, formatDay, type HeatmapFilters, hasActiveFilters, parseDay } from '../filters'
import { SEVERITIES, SEVERITY_LABEL, SEVERITY_PRESSED } from '../severity'
import type { IncidentCategory, Severity } from '../types'

const RANGES: { value: DateRange; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom' },
]

type HeatmapFilterPanelProps = {
  value: HeatmapFilters
  categories: IncidentCategory[]
  onApply: (filters: HeatmapFilters) => void
  onClear: () => void
}

export function HeatmapFilterPanel({ value, categories, onApply, onClear }: HeatmapFilterPanelProps) {
  const [draft, setDraft] = useState<HeatmapFilters>(value)
  const [customError, setCustomError] = useState(false)

  const set = (patch: Partial<HeatmapFilters>) => setDraft((current) => ({ ...current, ...patch }))

  const customRange: DayRange | undefined = draft.from
    ? { from: parseDay(draft.from) ?? undefined, to: parseDay(draft.to) ?? undefined }
    : undefined

  const apply = () => {
    if (draft.range === 'custom' && !(draft.from && draft.to)) {
      setCustomError(true)
      return
    }
    onApply(draft)
  }

  const categoryItems = [
    { label: 'All categories', value: null },
    ...categories.map((c) => ({ label: c.name, value: c.id })),
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label>Category</Label>
        <Select
          items={categoryItems}
          value={draft.categoryId}
          onValueChange={(next) => set({ categoryId: next as number | null })}
        >
          <SelectTrigger className="w-full bg-card" aria-label="Category">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            {categoryItems.map((item) => (
              <SelectItem key={item.value ?? 'all'} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2">
        <Label id="heatmap-severity-label">Severity</Label>
        <ToggleGroup
          aria-labelledby="heatmap-severity-label"
          spacing={0}
          variant="outline"
          value={[draft.severity ?? 'all']}
          onValueChange={(next) => {
            // Pressing the selected segment again would leave nothing pressed.
            if (next[0]) set({ severity: next[0] === 'all' ? null : (next[0] as Severity) })
          }}
          className="w-full"
        >
          <ToggleGroupItem value="all" className="h-10 flex-1 font-mono text-[12px] uppercase">
            All
          </ToggleGroupItem>
          {SEVERITIES.map((severity) => (
            <ToggleGroupItem
              key={severity}
              value={severity}
              className={cn('h-10 flex-1 font-mono text-[12px] uppercase', SEVERITY_PRESSED[severity])}
            >
              {SEVERITY_LABEL[severity]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="flex flex-col gap-2">
        <Label id="heatmap-range-label">When</Label>
        <ToggleGroup
          aria-labelledby="heatmap-range-label"
          value={[draft.range]}
          onValueChange={(next) => {
            if (!next[0]) return
            setCustomError(false)
            set({ range: next[0] as DateRange })
          }}
          className="flex-wrap"
        >
          {RANGES.map((range) => (
            <ToggleGroupItem key={range.value} value={range.value} size="sm">
              {range.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {draft.range === 'custom' && (
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  variant="outline"
                  aria-invalid={customError || undefined}
                  className="justify-between font-sans text-[15px] normal-case"
                />
              }
            >
              {customRange?.from
                ? `${format(customRange.from, 'MMM d, yyyy')} – ${customRange.to ? format(customRange.to, 'MMM d, yyyy') : '…'}`
                : 'Pick a date range'}
              <CalendarIcon />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar
                mode="range"
                selected={customRange}
                onSelect={(range) => {
                  setCustomError(false)
                  set({
                    from: range?.from ? formatDay(range.from) : null,
                    to: range?.to ? formatDay(range.to) : null,
                  })
                }}
                disabled={{ after: new Date() }}
                defaultMonth={customRange?.from}
              />
            </PopoverContent>
          </Popover>
        )}
        {customError && (
          <p className="font-mono text-[11px] tracking-wide text-destructive uppercase">Pick a start and end date</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={onClear} disabled={!hasActiveFilters(value) && !hasActiveFilters(draft)}>
          Clear filters
        </Button>
        <Button onClick={apply} className="justify-between">
          Apply <span className="text-lg leading-none">↗</span>
        </Button>
      </div>
    </div>
  )
}
