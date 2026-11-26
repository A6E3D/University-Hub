// Owner: Muhammad Abeed Hassan.
import type { YearOfStudy } from '@/types/user'

const YEARS: Record<YearOfStudy, string> = {
  '1': '1st year',
  '2': '2nd year',
  '3': '3rd year',
  '4': '4th year',
  '5+': '5th year+',
  grad: 'Grad student',
}

/** "4" -> "4th year". Same choices as the onboarding wizard. */
export function yearLabel(year: YearOfStudy | null): string | null {
  return year ? YEARS[year] : null
}

export const YEAR_OPTIONS = Object.entries(YEARS) as [YearOfStudy, string][]
