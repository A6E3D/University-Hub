/** GET /buildings (docs/team-plan.md §5.1). */
export type Building = {
  id: number
  name: string
  code: string | null
  latitude: number
  longitude: number
}
