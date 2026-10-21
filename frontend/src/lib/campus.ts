import type { LatLngBoundsExpression, LatLngTuple } from 'leaflet'

/** University of Saskatchewan main campus. */
export const CAMPUS_CENTER: LatLngTuple = [52.1324, -106.634]

export const CAMPUS_ZOOM = 16

/** Same box the backend validates pin/incident coordinates against
 * (~0.02° around the centre). */
export const CAMPUS_BOUNDS: LatLngBoundsExpression = [
  [CAMPUS_CENTER[0] - 0.02, CAMPUS_CENTER[1] - 0.02],
  [CAMPUS_CENTER[0] + 0.02, CAMPUS_CENTER[1] + 0.02],
]
