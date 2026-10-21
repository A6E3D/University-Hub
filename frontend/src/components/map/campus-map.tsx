// Owner: Borhan Uddin. Shared by the campus map (Borhan), pin placement
// (Abeed) and the incident heat map / location picker (Shabab) - keep these
// props stable.
import 'leaflet/dist/leaflet.css'
import L, { type LatLngTuple } from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { MapContainer, TileLayer, ZoomControl } from 'react-leaflet'
import { CAMPUS_BOUNDS, CAMPUS_CENTER, CAMPUS_ZOOM } from '@/lib/campus'
import { cn } from '@/lib/utils'

// Leaflet resolves its default marker images from a CSS-relative path that
// Vite's bundling breaks, so point it at the imported assets instead.
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

type CampusMapProps = {
  className?: string
  children?: React.ReactNode
  center?: LatLngTuple
  zoom?: number
}

/** OpenStreetMap tiles centred on campus. Children are react-leaflet layers
 * (markers, heat layers, controls) and can use `useMap()`. */
export function CampusMap({ className, children, center = CAMPUS_CENTER, zoom = CAMPUS_ZOOM }: CampusMapProps) {
  return (
    <MapContainer
      center={center}
      zoom={zoom}
      minZoom={14}
      maxBounds={CAMPUS_BOUNDS}
      maxBoundsViscosity={0.8}
      scrollWheelZoom
      zoomControl={false}
      // `isolate` keeps Leaflet's high z-index panes below our dialogs/menus;
      // `uh-campus-map` applies the design's greyscale tiles (index.css).
      className={cn('uh-campus-map isolate z-0 h-full min-h-80 w-full', className)}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ZoomControl position="bottomright" />
      {children}
    </MapContainer>
  )
}
