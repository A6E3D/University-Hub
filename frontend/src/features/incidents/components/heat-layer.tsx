// Owner: Mir Shabab Hasnat (S2). leaflet.heat as a react-leaflet child.
import L from 'leaflet'
// Order matters: the plugin attaches itself to the global `L` that
// importing leaflet sets up.
import 'leaflet.heat'
import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'

/** Heat gradient mint -> yellow -> orange -> red, read from the design tokens. */
function brandGradient(): Record<number, string> {
  const style = getComputedStyle(document.documentElement)
  const token = (name: string) => style.getPropertyValue(name).trim()
  return {
    0.2: token('--brand-mint'),
    0.5: token('--brand-yellow'),
    0.75: token('--brand-orange'),
    1: token('--brand-red'),
  }
}

/** `points` are [lat, lng, weight] with weight in 0..1. */
export function HeatLayer({ points }: { points: L.HeatLatLngTuple[] }) {
  const map = useMap()
  const layerRef = useRef<L.HeatLayer | null>(null)

  useEffect(() => {
    const layer = L.heatLayer([], {
      radius: 30,
      blur: 22,
      max: 1,
      maxZoom: 17,
      minOpacity: 0.35,
      gradient: brandGradient(),
    }).addTo(map)
    layerRef.current = layer
    return () => {
      layer.remove()
      layerRef.current = null
    }
  }, [map])

  useEffect(() => {
    layerRef.current?.setLatLngs(points)
  }, [points])

  return null
}
