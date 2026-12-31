import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchOrder } from '../api/restaurant'
import { errorMessage } from '../api/client'
import { DeliveryMap } from '../components/DeliveryMap'
import { paymentLabel } from '../components/PaymentPicker'
import { OrderItems } from '../components/OrderItems'
import { OrderReceipt } from '../components/OrderReceipt'
import { OrderReview } from '../components/OrderReview'
import { OrderTimeline } from '../components/OrderTimeline'
import { PageSpinner } from '../components/Spinner'
import { isActiveOrder, normalizeStatus } from '../lib/orderFlow'
import { displayOrderNumber, formatAddress, money, refName, when } from '../lib/format'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { loadCatalog } from '../store/slices/catalogSlice'
import { guestPaths } from '../lib/guestPaths'
import { orderTypeLabel, statusLabel, useI18n } from '../i18n/LanguageContext'
import type { Order } from '../types'
import { alert, btnGhost, btnSmall, empty, kicker, muted, page, panel, pill, stack, title } from '../ui'

function ownerId(order: Order) {
  return typeof order.customer === 'string' ? order.customer : order.customer?._id
}

export function OrderDetailsPage() {
  const { t } = useI18n()
  const { id } = useParams()
  const dispatch = useAppDispatch()
  const customer = useAppSelector((state) => state.auth.customer)
  const paths = guestPaths(Boolean(customer))
  const live = useAppSelector((state) => state.orders.orders.find((order) => order._id === id) ?? state.orders.lastPlaced)
  const [order, setOrder] = useState<Order | null>(live && live._id === id ? live : null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(!order)

  useEffect(() => {
    void dispatch(loadCatalog())
  }, [dispatch])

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
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <p className={kicker}>{t('tickets')}</p>
          <h2 className={title}>{t('orderDetails')}</h2>
        </div>
        <Link className={`${btnGhost} ${btnSmall}`} to={paths.orders}>
          {t('backToOrders')}
        </Link>
      </div>
      {error && <p className={`${alert} mt-4`}>{error}</p>}
      {loading ? (
        <PageSpinner label={t('loadingOrder')} />
      ) : !order || !allowed ? (
        <p className={empty}>{t('orderNotFound')}</p>
      ) : (
        <div className={`${stack} mt-4`}>
          <OrderReceipt order={order} />
          <article className={`${panel} ${stack} print:hidden`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <strong className="font-serif text-2xl font-medium">{displayOrderNumber(order.orderNumber)}</strong>
                <p className={`${muted} mt-1`}>
                  {when(order.createdAt)} · {orderTypeLabel(t, order.orderType)} · {refName(order.table, t('noTable'))}
                </p>
              </div>
              <span className={pill(normalizeStatus(order))}>{statusLabel(t, normalizeStatus(order))}</span>
            </div>
            {(order.guestName || order.guestPhone) && (
              <p>
                {order.guestName || t('guest')}
                {order.guestPhone ? ` · ${order.guestPhone}` : ''}
              </p>
            )}
            {order.deliveryAddress?.line1 && <p>{formatAddress(order.deliveryAddress)}</p>}
            {order.paymentMethod && (
              <p>
                <span className={muted}>{t('payment')}</span>
                <br />
                {paymentLabel(t, order.paymentMethod)}
              </p>
            )}
            {order.orderType === 'delivery' && order.status === 'delivered' && (
              <p className={muted}>{t('guestCheckEmailOtp')}</p>
            )}
            {order.cancelReason && <p className={alert}>{order.cancelReason}</p>}
          </article>
          {isActiveOrder(order) && (
            <article className={`${panel} ${stack} print:hidden`}>
              <h3 className="font-serif text-2xl font-medium">{t('orderTimeline')}</h3>
              <OrderTimeline order={order} />
            </article>
          )}
          {order.orderType === 'delivery' && order.status !== 'cancelled' && (
            <div className="print:hidden">
              <DeliveryMap order={order} />
            </div>
          )}
          <article className={`${panel} ${stack} print:hidden`}>
            <h3 className="font-serif text-2xl font-medium">{t('items')}</h3>
            <OrderItems items={order.items} detailed />
            <strong className="font-serif text-3xl font-medium">{money(order.subtotal)}</strong>
          </article>
          <div className="print:hidden">
            <OrderReview order={order} />
          </div>
        </div>
      )}
    </div>
  )
}
