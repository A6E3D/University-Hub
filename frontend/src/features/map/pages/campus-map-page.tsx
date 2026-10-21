// Owner: Borhan Uddin (B6, B7).
import { CampusMap } from '@/components/map/campus-map'
import { PinPlacementControl } from '@/features/map/components/pin-placement-control'

export function CampusMapPage() {
  return (
    <div className="flex h-[calc(100svh-3.5rem)] flex-col">
      <CampusMap>
        <PinPlacementControl moveEventId={null} onDone={() => {}} />
      </CampusMap>
    </div>
  )
}
