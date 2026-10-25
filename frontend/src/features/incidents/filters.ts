// Owner: Mir Shabab Hasnat (S2). Heat map filters <-> URL query string, so a
// filtered view is shareable and survives refresh / back.
import { format, isValid, parse, subDays } from 'date-fns'
import { SEVERITIES } from './severity'
import type { Severity } from './types'

export type DateRange = 'all' | '7d' | '30d' | 'custom'

export type HeatmapFilters = {
  categoryId: number | null
  severity: Severity | null
  range: DateRange
  /** yyyy-MM-dd, only used when range is 'custom'. */
  from: string | null
  to: string | null
}

export const NO_FILTERS: HeatmapFilters = { categoryId: null, severity: null, range: 'all', from: null, to: null }

/** GET /incidents/heatmap (and /summary) query params. */
export type HeatmapQuery = { category_id?: number; severity?: Severity; from?: string; to?: string }

const DAY = 'yyyy-MM-dd'

export function parseDay(value: string | null): Date | null {
  if (!value) return null
  const date = parse(value, DAY, new Date())
  return isValid(date) ? date : null
}

export function formatDay(date: Date): string {
  return format(date, DAY)
}

export function filtersFromParams(params: URLSearchParams): HeatmapFilters {
  const category = Number(params.get('category_id'))
  const severity = params.get('severity') as Severity | null
  const range = params.get('range') as DateRange | null
  const from = parseDay(params.get('from'))
  const to = parseDay(params.get('to'))

  const filters: HeatmapFilters = {
    categoryId: Number.isInteger(category) && category > 0 ? category : null,
    severity: severity && SEVERITIES.includes(severity) ? severity : null,
    range: range === '7d' || range === '30d' ? range : 'all',
    from: null,
    to: null,
  }
  // A custom range needs both ends, in order; anything else falls back to all time.
  if (range === 'custom' && from && to && from <= to) {
    filters.range = 'custom'
    filters.from = formatDay(from)
    filters.to = formatDay(to)
  }
  return filters
}

export function filtersToParams(filters: HeatmapFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.categoryId !== null) params.set('category_id', String(filters.categoryId))
  if (filters.severity) params.set('severity', filters.severity)
  if (filters.range !== 'all') params.set('range', filters.range)
  if (filters.range === 'custom' && filters.from && filters.to) {
    params.set('from', filters.from)
    params.set('to', filters.to)
  }
  return params
}

/** Resolves the relative presets against today. */
export function filtersToQuery(filters: HeatmapFilters): HeatmapQuery {
  const query: HeatmapQuery = {}
  if (filters.categoryId !== null) query.category_id = filters.categoryId
  if (filters.severity) query.severity = filters.severity
  const today = new Date()
  if (filters.range === '7d' || filters.range === '30d') {
    query.from = formatDay(subDays(today, filters.range === '7d' ? 6 : 29))
    query.to = formatDay(today)
  } else if (filters.range === 'custom' && filters.from && filters.to) {
    query.from = filters.from
    query.to = filters.to
  }
  return query
}

export function hasActiveFilters(filters: HeatmapFilters): boolean {
  return filters.categoryId !== null || filters.severity !== null || filters.range !== 'all'
}
