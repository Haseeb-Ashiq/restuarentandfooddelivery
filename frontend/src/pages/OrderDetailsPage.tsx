import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchOrder } from '../api/restaurant'
import { errorMessage } from '../api/client'
import { OrderTimeline } from '../components/OrderTimeline'
import { PageSpinner } from '../components/Spinner'
import { isActiveOrder, normalizeStatus } from '../lib/orderFlow'
import { formatAddress, money, refName, when } from '../lib/format'
import { useAppSelector } from '../store/hooks'
import type { Order } from '../types'
import { alert, btnGhost, btnSmall, empty, kicker, muted, page, panel, pill, stack, title } from '../ui'

function ownerId(order: Order) {
  return typeof order.customer === 'string' ? order.customer : order.customer?._id
}

export function OrderDetailsPage() {
  const { id } = useParams()
  const customer = useAppSelector((state) => state.auth.customer)
  const live = useAppSelector((state) => state.orders.orders.find((order) => order._id === id) ?? state.orders.lastPlaced)
  const [order, setOrder] = useState<Order | null>(live && live._id === id ? live : null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(!order)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    void fetchOrder(id)
      .then((profile) => {
        if (!cancelled) setOrder(profile)
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setOrder(null)
          setError(errorMessage(reason))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    if (live && live._id === id) setOrder((current) => ({ ...(current ?? live), ...live }))
  }, [live, id])

  const allowed =
    order &&
    (!customer
      ? live?._id === order._id
      : ownerId(order) === customer._id || live?._id === order._id)

  return (
    <div className={page}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>Tickets</p>
          <h2 className={title}>Order details</h2>
        </div>
        <Link className={`${btnGhost} ${btnSmall}`} to="/orders">
          Back to orders
        </Link>
      </div>
      {error && <p className={`${alert} mt-4`}>{error}</p>}
      {loading ? (
        <PageSpinner label="Loading order…" />
      ) : !order || !allowed ? (
        <p className={empty}>That order could not be found.</p>
      ) : (
        <div className={`${stack} mt-4`}>
          <article className={`${panel} ${stack}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <strong className="font-serif text-2xl font-medium">{order.orderNumber}</strong>
                <p className={`${muted} mt-1`}>
                  {when(order.createdAt)} · {order.orderType} · {refName(order.table, 'No table')}
                </p>
              </div>
              <span className={pill(normalizeStatus(order))}>{normalizeStatus(order)}</span>
            </div>
            {(order.guestName || order.guestPhone) && (
              <p>
                {order.guestName || 'Guest'}
                {order.guestPhone ? ` · ${order.guestPhone}` : ''}
              </p>
            )}
            {order.deliveryAddress?.line1 && <p>{formatAddress(order.deliveryAddress)}</p>}
            {order.cancelReason && <p className={alert}>{order.cancelReason}</p>}
          </article>
          {isActiveOrder(order) && (
            <article className={`${panel} ${stack}`}>
              <h3 className="font-serif text-2xl font-medium">Order timeline</h3>
              <OrderTimeline order={order} />
            </article>
          )}
          <article className={`${panel} ${stack}`}>
            <h3 className="font-serif text-2xl font-medium">Items</h3>
            {order.items.map((item, index) => (
              <div className="flex items-start justify-between gap-3" key={`${item.menuItem}-${index}`}>
                <div>
                  <p>
                    {item.quantity} × {item.name}
                  </p>
                  {item.specialInstructions && <p className={`${muted} text-sm`}>{item.specialInstructions}</p>}
                </div>
                <span>{money((item.subtotal ?? item.unitPrice * item.quantity) || 0)}</span>
              </div>
            ))}
            <strong className="font-serif text-3xl font-medium">{money(order.subtotal)}</strong>
          </article>
        </div>
      )}
    </div>
  )
}
