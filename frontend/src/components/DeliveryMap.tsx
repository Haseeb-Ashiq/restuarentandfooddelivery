import { formatAddress } from '../lib/format'
import { normalizeStatus } from '../lib/orderFlow'
import { statusLabel, useI18n } from '../i18n/LanguageContext'
import type { Order } from '../types'
import { muted, panel, pill, stack } from '../ui'

type RiderStage = 'kitchen' | 'route' | 'door'

function riderStage(order: Order): RiderStage {
  const status = normalizeStatus(order)
  if (status === 'delivered' || status === 'completed') return 'door'
  if (status === 'dispatch') return 'route'
  return 'kitchen'
}

function riderPoint(stage: RiderStage) {
  if (stage === 'door') return { x: 228, y: 128 }
  if (stage === 'route') return { x: 188, y: 116 }
  return { x: 112, y: 172 }
}

function ScooterRider() {
  return (
    <g>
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
      <path d="M4 24h16M12 18v12M6 17h14M13 12v10" stroke="#8a4b12" strokeWidth="1.1" />
      <path d="M28 34c2-8 8-12 14-10l4 8c-6 2-12 4-18 2Z" fill="#c4512c" />
      <path d="M30 24c1-6 6-9 11-8 2 4 2 8 0 11-5 1-9-1-11-3Z" fill="#c4512c" />
      <path d="M40 20c6 1 12 4 16 8" fill="none" stroke="#f0b48a" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M36 28c-1 6 1 12 6 14h8" fill="none" stroke="#1c1410" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M42 42h10" stroke="#1c1410" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="40" cy="14" r="5.2" fill="#f0b48a" />
      <path d="M34.5 13c1-6 10-7 12-1 0 1-2 1-4 0-3 0-6 1-8 1Z" fill="#c4512c" />
      <path d="M45 13h6c1 0 1 2-1 2h-5Z" fill="#9a3b1c" />
      <path d="M35 12c1-2 3-3 5-3" fill="#1c1410" />
    </g>
  )
}

export function DeliveryMap({ order }: { order: Order }) {
  const { t } = useI18n()
  const stage = riderStage(order)
  const rider = riderPoint(stage)
  const destination = formatAddress(order.deliveryAddress) || t('deliveryAddress')
  const riderCopy =
    stage === 'door' ? t('riderAtDoor') : stage === 'route' ? t('riderOnTheWay') : t('riderAtKitchen')

  return (
    <article className={`${panel} ${stack}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-2xl font-medium">{t('deliveryMap')}</h3>
          <p className={muted}>{t('deliveryMapLead')}</p>
        </div>
        <span className={pill(normalizeStatus(order))}>{statusLabel(t, normalizeStatus(order))}</span>
      </div>
      <div className="delivery-map overflow-hidden rounded-2xl border border-line">
        <svg viewBox="0 0 360 260" className="block h-auto w-full" role="img" aria-label={t('deliveryMap')}>
          <rect width="360" height="260" fill="#e7efe4" />
          <path d="M0 0h360v260H0z" fill="#efe6d4" />
          <path d="M18 28c28-16 62-10 78 12 18-22 54-24 74-4 22-18 58-12 70 10 20-8 48 4 54 26v28H18V28Z" fill="#d7e4cf" />
          <path d="M250 168c22-8 48-2 62 16 10 14 8 34-8 44H214c-8-16 8-48 36-60Z" fill="#d3e0c8" />
          <path d="M0 86h360" stroke="#f7f1e6" strokeWidth="18" />
          <path d="M0 168h360" stroke="#f7f1e6" strokeWidth="16" />
          <path d="M78 0v260" stroke="#f7f1e6" strokeWidth="16" />
          <path d="M196 0v260" stroke="#f7f1e6" strokeWidth="14" />
          <path d="M292 0v260" stroke="#f7f1e6" strokeWidth="16" />
          <path d="M0 86h360" stroke="#fffaf4" strokeWidth="2" strokeDasharray="8 10" />
          <path d="M0 168h360" stroke="#fffaf4" strokeWidth="2" strokeDasharray="8 10" />
          <path d="M78 0v260" stroke="#fffaf4" strokeWidth="2" strokeDasharray="8 10" />
          <path d="M196 0v260" stroke="#fffaf4" strokeWidth="2" strokeDasharray="8 10" />
          <path d="M292 0v260" stroke="#fffaf4" strokeWidth="2" strokeDasharray="8 10" />
          <path
            className={stage === 'route' ? 'delivery-route-live' : undefined}
            d="M78 196 C 110 196, 128 168, 148 148 S 196 118, 228 108 S 276 86, 292 78"
            fill="none"
            stroke="#c4512c"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={stage === 'kitchen' ? '7 8' : undefined}
          />
          <g transform="translate(78 196)">
            <circle r="16" fill="#1c1410" />
            <path d="M-6 4h12v6H-6zM-4-6h8v8h-8z" fill="#e7c27a" />
            <text y="32" textAnchor="middle" fill="#1c1410" fontSize="11" fontFamily="Outfit, sans-serif">
              {t('restaurantPin')}
            </text>
          </g>
          <g transform="translate(292 78)">
            <circle r="16" fill="#c4512c" />
            <path d="M-6 2 0-6 6 2v8H-6V2Z" fill="#fffaf4" />
            <text x="18" y="4" textAnchor="start" fill="#1c1410" fontSize="11" fontFamily="Outfit, sans-serif">
              {t('yourDoorPin')}
            </text>
          </g>
          <g className={stage === 'route' ? 'delivery-rider-live' : undefined} transform={`translate(${rider.x} ${rider.y})`}>
            <circle className="delivery-rider-pulse" r="18" fill="#e7c27a" opacity="0.4" />
            <g transform="translate(-19 -16) scale(0.48)">
              <ScooterRider />
            </g>
          </g>
        </svg>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-cream px-3 py-2.5">
          <p className={`${muted} text-sm`}>{t('restaurantPin')}</p>
          <strong>{t('lanternStreet')}</strong>
        </div>
        <div className="rounded-xl border border-line bg-cream px-3 py-2.5">
          <p className={`${muted} text-sm`}>{t('deliveryRider')}</p>
          <div className="mt-1 flex items-center gap-2">
            <svg viewBox="0 0 78 56" className="h-10 w-14 shrink-0" aria-hidden="true">
              <ScooterRider />
            </svg>
            <strong>{riderCopy}</strong>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-cream px-3 py-2.5">
          <p className={`${muted} text-sm`}>{t('yourDoorPin')}</p>
          <strong>{destination}</strong>
        </div>
      </div>
    </article>
  )
}
