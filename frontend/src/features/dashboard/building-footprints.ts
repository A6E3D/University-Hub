import type { PathOptions } from 'leaflet'
import type { MultiPolygon, Polygon, Position } from 'geojson'
import rawFootprintsData from './building-footprints.geojson?raw'

export type BuildingFootprintGeometry = Polygon | MultiPolygon

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPosition(value: unknown): value is Position {
  return Array.isArray(value) && value.length >= 2 && value.every(
    (coordinate) => typeof coordinate === 'number' && Number.isFinite(coordinate),
  )
}

function isRing(value: unknown): value is Position[] {
  return Array.isArray(value) && value.length >= 4 && value.every(isPosition)
}

function isPolygonCoordinates(value: unknown): value is Position[][] {
  return Array.isArray(value) && value.length > 0 && value.every(isRing)
}

function isFootprintGeometry(value: unknown): value is BuildingFootprintGeometry {
  if (!isRecord(value) || !Array.isArray(value.coordinates)) return false
  if (value.type === 'Polygon') return isPolygonCoordinates(value.coordinates)
  return (
    value.type === 'MultiPolygon' &&
    value.coordinates.length > 0 &&
    value.coordinates.every(isPolygonCoordinates)
  )
}

const footprintsData: unknown = JSON.parse(rawFootprintsData)
if (!isRecord(footprintsData) || !Array.isArray(footprintsData.features)) {
  throw new Error('Building footprint data is not a GeoJSON FeatureCollection.')
}

const footprints = new Map<string, BuildingFootprintGeometry>()
for (const feature of footprintsData.features) {
  if (!isRecord(feature)) continue
  const properties = feature.properties
  const geometry = feature.geometry
  const code = isRecord(properties) ? properties.building_code : null
  if (typeof code === 'string' && isFootprintGeometry(geometry)) {
    footprints.set(code, geometry)
  }
}

export function getBuildingFootprint(code: string | null): BuildingFootprintGeometry | null {
  return code ? footprints.get(code) ?? null : null
}

const rootStyles = getComputedStyle(document.documentElement)
export const BUILDING_FOOTPRINT_STYLE: PathOptions = {
  color: rootStyles.getPropertyValue('--brand-red').trim(),
  weight: 4,
  dashArray: '8 5',
  fillColor: rootStyles.getPropertyValue('--brand-yellow').trim(),
  fillOpacity: 0.6,
}
