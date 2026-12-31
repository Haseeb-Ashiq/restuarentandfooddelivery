import { useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet'
import { formatAddress } from '../lib/format'
import {
  RESTAURANT_POINT,
  distanceMeters,
  fetchRoute,
  geocodeAddress,
  pointAlongRoute,
  type GeoPoint,
} from '../lib/deliveryGeo'
import { normalizeStatus } from '../lib/orderFlow'
import { statusLabel, useI18n } from '../i18n/LanguageContext'
import { useSettings } from '../settings/SettingsContext'
import type { Order } from '../types'
import { muted, panel, pill, stack } from '../ui'
import { Spinner } from './Spinner'
import 'leaflet/dist/leaflet.css'

type RiderStage = 'kitchen' | 'route' | 'door'

function riderStage(order: Order): RiderStage {
  const status = normalizeStatus(order)
  if (status === 'delivered' || status === 'completed') return 'door'
  if (status === 'dispatch') return 'route'
  return 'kitchen'
}

const SCOOTER_SVG = `
<svg viewBox="0 0 78 56" width="42" height="30" aria-hidden="true">
  <ellipse cx="39" cy="52" rx="24" ry="3" fill="#1c1410" opacity="0.12" />
  <circle cx="18" cy="44" r="8.5" fill="#2a211c" />
  <circle cx="18" cy="44" r="4.4" fill="#d9cfc3" />
  <circle cx="62" cy="44" r="8.5" fill="#2a211c" />
  <circle cx="62" cy="44" r="4.4" fill="#d9cfc3" />
  <path d="M10 40c2-10 12-16 24-16h8l8 8h10c8 0 14 5 16 12H12c-2-1-3-2-2-4Z" fill="#c4512c" />
  <path d="M42 24c8-1 16 2 20 8l8 2c3 1 5 4 4 7H52l-6-9H42Z" fill="#9a3b1c" />
  <path d="M58 28h8l3 4h-9Z" fill="#e7c27a" />
  <path d="M12 36h18v6H12Z" fill="#9a3b1c" />
  <rect x="4" y="18" width="16" height="12" rx="1.2" fill="#e0a03a" />
  <rect x="6" y="12" width="14" height="10" rx="1.2" fill="#c9842a" />
  <path d="M4 24h16M12 18v12M6 17h14M13 12v10" stroke="#8a4b12" stroke-width="1.1" />
  <path d="M28 34c2-8 8-12 14-10l4 8c-6 2-12 4-18 2Z" fill="#c4512c" />
  <path d="M30 24c1-6 6-9 11-8 2 4 2 8 0 11-5 1-9-1-11-3Z" fill="#c4512c" />
  <path d="M40 20c6 1 12 4 16 8" fill="none" stroke="#f0b48a" stroke-width="3.2" stroke-linecap="round" />
  <path d="M36 28c-1 6 1 12 6 14h8" fill="none" stroke="#1c1410" stroke-width="4.2" stroke-linecap="round" />
  <path d="M42 42h10" stroke="#1c1410" stroke-width="3.4" stroke-linecap="round" />
  <circle cx="40" cy="14" r="5.2" fill="#f0b48a" />
  <path d="M34.5 13c1-6 10-7 12-1 0 1-2 1-4 0-3 0-6 1-8 1Z" fill="#c4512c" />
  <path d="M45 13h6c1 0 1 2-1 2h-5Z" fill="#9a3b1c" />
  <path d="M35 12c1-2 3-3 5-3" fill="#1c1410" />
</svg>`

function pinIcon(kind: 'restaurant' | 'door') {
  const fill = kind === 'restaurant' ? '#1c1410' : '#c4512c'
  const glyph =
    kind === 'restaurant'
      ? '<path d="M10 16h12v6H10zM12 8h8v8h-8z" fill="#e7c27a" />'
      : '<path d="M10 14 16 8l6 6v8H10v-8Z" fill="#fffaf4" />'
  return L.divIcon({
    className: 'delivery-pin',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `<span class="delivery-pin-mark" style="background:${fill}"><svg viewBox="0 0 32 32" width="32" height="32">${glyph}</svg></span>`,
  })
}

function riderIcon(live: boolean, stage: RiderStage) {
  return L.divIcon({
    className: `delivery-rider-marker${live ? ' is-live' : ''}`,
    iconSize: [52, 40],
    iconAnchor: stage === 'route' ? [26, 28] : [26, 52],
    html: `<span class="delivery-rider-pulse"></span>${SCOOTER_SVG}`,
  })
}

function FitRoute({ points }: { points: GeoPoint[] }) {
  const map = useMap()
  useEffect(() => {
    if (points.length === 0) return
    map.fitBounds(
      L.latLngBounds(points.map((point) => [point.lat, point.lng])),
      { padding: [42, 42], maxZoom: 15 },
    )
  }, [map, points])
  return null
}

function ScooterRider() {
  return <span className="inline-block" dangerouslySetInnerHTML={{ __html: SCOOTER_SVG }} />
}

export function DeliveryMap({ order }: { order: Order }) {
  const { t } = useI18n()
  const { settings } = useSettings()
  const stage = riderStage(order)
  const destinationLabel = formatAddress(order.deliveryAddress) || t('deliveryAddress')
  const riderCopy =
    stage === 'door' ? t('riderAtDoor') : stage === 'route' ? t('riderOnTheWay') : t('riderAtKitchen')
  const [door, setDoor] = useState<GeoPoint | null>(null)
  const [route, setRoute] = useState<GeoPoint[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const query = [order.deliveryAddress?.line1, order.deliveryAddress?.area, order.deliveryAddress?.city, 'Pakistan']
      .filter(Boolean)
      .join(', ')

    void geocodeAddress(query || destinationLabel)
      .then(async (point) => {
        const nextDoor =
          distanceMeters(RESTAURANT_POINT, point) < 80
            ? { lat: point.lat + 0.012, lng: point.lng + 0.016 }
            : point
        const nextRoute = await fetchRoute(RESTAURANT_POINT, nextDoor)
        if (cancelled) return
        setDoor(nextDoor)
        setRoute(nextRoute)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [destinationLabel, order.deliveryAddress?.area, order.deliveryAddress?.city, order.deliveryAddress?.line1])

  const rider = useMemo(() => {
    if (!door) return RESTAURANT_POINT
    if (stage === 'door') return door
    if (stage === 'route') return pointAlongRoute(route.length ? route : [RESTAURANT_POINT, door], 0.48)
    return RESTAURANT_POINT
  }, [door, route, stage])

  const boundsPoints = route.length ? route : door ? [RESTAURANT_POINT, door] : [RESTAURANT_POINT]
  const line = (route.length ? route : door ? [RESTAURANT_POINT, door] : []).map(
    (point) => [point.lat, point.lng] as [number, number],
  )

  return (
    <article className={`${panel} ${stack}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-2xl font-medium">{t('deliveryMap')}</h3>
          <p className={muted}>{t('deliveryMapLead')}</p>
        </div>
        <span className={pill(normalizeStatus(order))}>{statusLabel(t, normalizeStatus(order))}</span>
      </div>
      <div className="delivery-map overflow-hidden rounded-2xl border border-line" dir="ltr">
        {loading || !door ? (
          <div className="grid h-[22rem] place-items-center bg-[#efe6d4]">
            <div className="flex items-center gap-2 text-bark">
              <Spinner size="sm" />
              {t('mapLoading')}
            </div>
          </div>
        ) : (
          <MapContainer
            center={[RESTAURANT_POINT.lat, RESTAURANT_POINT.lng]}
            zoom={13}
            scrollWheelZoom={false}
            className="h-[22rem] w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitRoute points={boundsPoints} />
            {line.length >= 2 && (
              <Polyline
                positions={line}
                pathOptions={{
                  color: '#c4512c',
                  weight: 5,
                  opacity: 0.9,
                  dashArray: stage === 'kitchen' ? '8 10' : undefined,
                }}
              />
            )}
            <Marker position={[RESTAURANT_POINT.lat, RESTAURANT_POINT.lng]} icon={pinIcon('restaurant')} zIndexOffset={200} />
            <Marker position={[door.lat, door.lng]} icon={pinIcon('door')} zIndexOffset={200} />
            <Marker position={[rider.lat, rider.lng]} icon={riderIcon(stage === 'route', stage)} zIndexOffset={400} />
          </MapContainer>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-cream px-3 py-2.5">
          <p className={`${muted} text-sm`}>{t('restaurantPin')}</p>
          <strong>{settings.address || t('lanternStreet')}</strong>
        </div>
        <div className="rounded-xl border border-line bg-cream px-3 py-2.5">
          <p className={`${muted} text-sm`}>{t('deliveryRider')}</p>
          <div className="mt-1 flex items-center gap-2">
            <ScooterRider />
            <strong>{riderCopy}</strong>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-cream px-3 py-2.5">
          <p className={`${muted} text-sm`}>{t('yourDoorPin')}</p>
          <strong>{destinationLabel}</strong>
        </div>
      </div>
    </article>
  )
}
