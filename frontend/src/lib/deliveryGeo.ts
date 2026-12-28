export type GeoPoint = { lat: number; lng: number }

export const RESTAURANT_POINT: GeoPoint = { lat: 31.5204, lng: 74.3587 }

const GEO_CACHE_KEY = 'rf_geo_cache'

function readCache() {
  try {
    return JSON.parse(sessionStorage.getItem(GEO_CACHE_KEY) ?? '{}') as Record<string, GeoPoint>
  } catch {
    return {}
  }
}

function writeCache(query: string, point: GeoPoint) {
  const next = { ...readCache(), [query]: point }
  sessionStorage.setItem(GEO_CACHE_KEY, JSON.stringify(next))
}

function hashOffset(value: string) {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  const angle = (hash % 360) * (Math.PI / 180)
  const distance = 0.012 + (hash % 18) / 1000
  return {
    lat: Math.sin(angle) * distance,
    lng: Math.cos(angle) * distance,
  }
}

export function fallbackPoint(query: string, origin = RESTAURANT_POINT): GeoPoint {
  const offset = hashOffset(query || 'door')
  return { lat: origin.lat + offset.lat, lng: origin.lng + offset.lng }
}

export function distanceMeters(a: GeoPoint, b: GeoPoint) {
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

async function nominatim(query: string): Promise<GeoPoint | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) return null
  const rows = (await response.json()) as { lat?: string; lon?: string }[]
  const lat = Number(rows[0]?.lat)
  const lng = Number(rows[0]?.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  return { lat, lng }
}

export async function geocodeAddress(query: string): Promise<GeoPoint> {
  const trimmed = query.trim()
  if (!trimmed) return fallbackPoint('door')
  const cached = readCache()[trimmed]
  if (cached) return cached

  try {
    const exact = await nominatim(trimmed)
    if (exact) {
      writeCache(trimmed, exact)
      return exact
    }

    const city = trimmed
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .slice(-2)
      .join(', ')
    const cityPoint = city && city !== trimmed ? await nominatim(city) : null
    const point = cityPoint ? fallbackPoint(trimmed, cityPoint) : fallbackPoint(trimmed)
    writeCache(trimmed, point)
    return point
  } catch {
    const point = fallbackPoint(trimmed)
    writeCache(trimmed, point)
    return point
  }
}

export async function fetchRoute(from: GeoPoint, to: GeoPoint): Promise<GeoPoint[]> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`
    const response = await fetch(url)
    if (!response.ok) throw new Error('route failed')
    const data = (await response.json()) as {
      routes?: { geometry?: { coordinates?: [number, number][] } }[]
    }
    const coordinates = data.routes?.[0]?.geometry?.coordinates ?? []
    const points = coordinates
      .map(([lng, lat]) => ({ lat, lng }))
      .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng))
    if (points.length >= 2) return points
  } catch {
    // Fall through to a straight line when the public router is unavailable.
  }
  return [from, to]
}

export function pointAlongRoute(route: GeoPoint[], ratio: number) {
  if (route.length === 0) return RESTAURANT_POINT
  if (route.length === 1 || ratio <= 0) return route[0]
  if (ratio >= 1) return route[route.length - 1]

  const lengths = route.slice(1).map((point, index) => distanceMeters(route[index], point))
  const total = lengths.reduce((sum, value) => sum + value, 0) || 1
  let remaining = total * ratio

  for (let index = 0; index < lengths.length; index += 1) {
    if (remaining <= lengths[index]) {
      const start = route[index]
      const end = route[index + 1]
      const local = lengths[index] === 0 ? 0 : remaining / lengths[index]
      return {
        lat: start.lat + (end.lat - start.lat) * local,
        lng: start.lng + (end.lng - start.lng) * local,
      }
    }
    remaining -= lengths[index]
  }

  return route[route.length - 1]
}
