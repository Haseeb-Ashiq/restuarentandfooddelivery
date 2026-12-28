import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchOrder } from '../api/restaurant'
import { errorMessage } from '../api/client'
import { OrderItems } from '../components/OrderItems'
import { paymentLabel } from '../components/PaymentPicker'
import { OrderTimeline } from '../components/OrderTimeline'
import { BusyOverlay, PageSpinner, Spinner } from '../components/Spinner'
import { formatAddress, money, refName, when } from '../lib/format'
import { isActiveOrder, normalizeStatus, statusesFor } from '../lib/orderFlow'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { loadCatalog } from '../store/slices/catalogSlice'
import { confirmOrderStatus } from '../store/slices/ordersSlice'
import { orderTypeLabel, statusLabel, useI18n } from '../i18n/LanguageContext'
import type { Order, OrderStatus } from '../types'
import { alert, btnGhost, btnSmall, empty, kicker, muted, panel, pill, stack, title } from '../ui'

export function StaffOrderDetailsPage() {
  const { t } = useI18n()
  const { id } = useParams()
  const dispatch = useAppDispatch()
  const live = useAppSelector((state) => state.orders.orders.find((order) => order._id === id))
  const busyId = useAppSelector((state) => state.orders.busyId)
  const statusError = useAppSelector((state) => state.orders.error)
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

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>{t('pass')}</p>
          <h2 className={title}>{t('orderDetails')}</h2>
        </div>
        <Link className={`${btnGhost} ${btnSmall}`} to="/staff/orders">
          {t('backToOrders')}
        </Link>
      </div>
      {(error || statusError) && <p className={alert}>{error || statusError}</p>}
      {loading ? (
        <PageSpinner label={t('loadingOrder')} />
      ) : !order ? (
        <p className={empty}>{t('orderNotFound')}</p>
      ) : (
        <div className={stack}>
          <article className={`${panel} ${stack}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <strong className="font-serif text-2xl font-medium">{order.orderNumber}</strong>
                <p className={`${muted} mt-1`}>
                  {when(order.createdAt)} · {orderTypeLabel(t, order.orderType)} · {refName(order.table, t('noTable'))}
                </p>
              </div>
              <span className={pill(normalizeStatus(order))}>{statusLabel(t, normalizeStatus(order))}</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <p>
                <span className={muted}>{t('guest')}</span>
                <br />
                {order.guestName || refName(order.customer)}
              </p>
              <p>
                <span className={muted}>{t('phone')}</span>
                <br />
                {order.guestPhone || '—'}
              </p>
              <p>
                <span className={muted}>{t('table')}</span>
                <br />
                {refName(order.table, t('noTable'))}
              </p>
              <p>
                <span className={muted}>{t('type')}</span>
                <br />
                <span className="capitalize">{orderTypeLabel(t, order.orderType)}</span>
              </p>
            </div>
            {order.deliveryAddress?.line1 && (
              <p>
                <span className={muted}>{t('deliveryAddress')}</span>
                <br />
                {formatAddress(order.deliveryAddress)}
              </p>
            )}
            {order.paymentMethod && (
              <p>
                <span className={muted}>{t('payment')}</span>
                <br />
                {paymentLabel(t, order.paymentMethod)}
              </p>
            )}
            {order.cancelReason && <p className={alert}>{order.cancelReason}</p>}
            <label className="grid max-w-xs gap-1 text-sm">
              <span className={muted}>{t('status')}</span>
              <div className="flex items-center gap-2">
                <select
                  className="w-full rounded-xl border border-line bg-white px-3 py-2"
                  value={normalizeStatus(order)}
                  disabled={busyId === order._id}
                  onChange={(event) =>
                    dispatch(confirmOrderStatus({ id: order._id, status: event.target.value as OrderStatus }))
                  }
                >
                  {statusesFor(order.orderType).map((item) => (
                    <option key={item} value={item}>
                      {statusLabel(t, item)}
                    </option>
                  ))}
                </select>
                {busyId === order._id && <Spinner size="sm" />}
              </div>
            </label>
          </article>
          {isActiveOrder(order) && (
            <article className={`${panel} ${stack}`}>
              <h3 className="font-serif text-2xl font-medium">{t('orderTimeline')}</h3>
              <OrderTimeline order={order} />
            </article>
          )}
          <article className={`${panel} ${stack}`}>
            <h3 className="font-serif text-2xl font-medium">{t('items')}</h3>
            <OrderItems items={order.items} detailed />
            <strong className="font-serif text-3xl font-medium">{money(order.subtotal)}</strong>
          </article>
        </div>
      )}
      <BusyOverlay show={Boolean(busyId)} label={t('updatingTicket')} />
    </div>
  )
}
