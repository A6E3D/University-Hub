// Owner: Mir Shabab Hasnat. The device's live location for the map dashboard.
// In testing mode (VITE_TESTING_MODE=true) it's always Place Riel and the
// browser is never asked, so location features can be tried off campus.
import { useEffect, useState } from 'react'
import { PLACE_RIEL, TESTING_MODE } from '@/lib/campus'

export type LocationStatus = 'locating' | 'found' | 'denied' | 'unavailable'

export type CurrentLocation = {
  position: [number, number] | null
  /** Metres; null when unknown. */
  accuracy: number | null
  status: LocationStatus
  testing: boolean
}

const TESTING_LOCATION: CurrentLocation = { position: PLACE_RIEL, accuracy: 15, status: 'found', testing: true }

function initial(): CurrentLocation {
  if (TESTING_MODE) return TESTING_LOCATION
  const supported = typeof navigator !== 'undefined' && 'geolocation' in navigator
  return { position: null, accuracy: null, status: supported ? 'locating' : 'unavailable', testing: false }
}

export function useCurrentLocation(): CurrentLocation {
  const [location, setLocation] = useState<CurrentLocation>(initial)

  useEffect(() => {
    if (TESTING_MODE || !('geolocation' in navigator)) return
    const id = navigator.geolocation.watchPosition(
      (pos) =>
        setLocation({
          position: [pos.coords.latitude, pos.coords.longitude],
          accuracy: pos.coords.accuracy,
          status: 'found',
          testing: false,
        }),
      (err) =>
        // Keep the last known position if a later update fails.
        setLocation((current) => ({
          ...current,
          status: err.code === err.PERMISSION_DENIED ? 'denied' : current.position ? 'found' : 'unavailable',
        })),
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [])

  return location
}
