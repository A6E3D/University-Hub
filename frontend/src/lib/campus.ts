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

/** Inside CAMPUS_BOUNDS - the backend rejects coordinates outside it. */
export function isOnCampus([lat, lng]: LatLngTuple): boolean {
  return Math.abs(lat - CAMPUS_CENTER[0]) <= 0.02 && Math.abs(lng - CAMPUS_CENTER[1]) <= 0.02
}

/** Place Riel Student Centre (seed/buildings.py): the testing-mode location. */
export const PLACE_RIEL: [number, number] = [52.1302, -106.6302]

/** VITE_TESTING_MODE=true in .env - fake location features at Place Riel. */
export const TESTING_MODE = import.meta.env.VITE_TESTING_MODE === 'true'
