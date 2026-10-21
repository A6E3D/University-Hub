// Owner: Muhammad Abeed Hassan (A4). Rendered by Borhan's map page inside
// <CampusMap> - the props are frozen (docs/team-plan.md §5.5).

export type PinPlacementControlProps = {
  /** Set by the pin side panel's "Move pin" button; null when idle. */
  moveEventId: number | null
  /** Call when placement ends; `saved` tells the map page to refresh pins. */
  onDone: (saved: boolean) => void
}

export function PinPlacementControl(props: PinPlacementControlProps) {
  void props
  return null
}
