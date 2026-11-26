// Owner: Mir Shabab Hasnat (S2). leaflet.heat as a react-leaflet child.
import L from 'leaflet'
// Order matters: the plugin attaches itself to the global `L` that
// importing leaflet sets up.
import 'leaflet.heat'
import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'

/** Gradient stops -> design token names. */
export type HeatGradient = Record<number, `--${string}`>

/** The incident gradient mint -> yellow -> orange -> red (the default). */
const INCIDENT_GRADIENT: HeatGradient = {
  0.2: '--brand-mint',
  0.5: '--brand-yellow',
  0.75: '--brand-orange',
  1: '--brand-red',
}

/** Resolves the token names to colours. */
function brandGradient(gradient: HeatGradient): Record<number, string> {
  const style = getComputedStyle(document.documentElement)
  return Object.fromEntries(
    Object.entries(gradient).map(([stop, name]) => [stop, style.getPropertyValue(name).trim()]),
  )
}

/** `points` are [lat, lng, weight] with weight in 0..1. `gradient` maps
 * stops to design tokens; it defaults to the incident colours. */
export function HeatLayer({ points, gradient = INCIDENT_GRADIENT }: { points: L.HeatLatLngTuple[]; gradient?: HeatGradient }) {
  const map = useMap()
  const layerRef = useRef<L.HeatLayer | null>(null)
  // By value, so an inline object literal doesn't rebuild the layer each render.
  const gradientKey = JSON.stringify(gradient)

  useEffect(() => {
    const layer = L.heatLayer([], {
      radius: 30,
      blur: 22,
      max: 1,
      maxZoom: 17,
      minOpacity: 0.35,
      gradient: brandGradient(JSON.parse(gradientKey) as HeatGradient),
    }).addTo(map)
    layerRef.current = layer
    return () => {
      layer.remove()
      layerRef.current = null
    }
  }, [map, gradientKey])

  // Also after a gradient change, which rebuilds the layer empty.
  useEffect(() => {
    layerRef.current?.setLatLngs(points)
  }, [points, gradientKey])

  return null
}
