import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchOrder } from '../api/restaurant'
import { errorMessage } from '../api/client'
import { DeliveryMap } from '../components/DeliveryMap'
import { OrderItems } from '../components/OrderItems'
import { OrderReceipt } from '../components/OrderReceipt'
import { paymentLabel } from '../components/PaymentPicker'
import { OrderTimeline } from '../components/OrderTimeline'
import { BusyOverlay, PageSpinner, Spinner } from '../components/Spinner'
import { displayOrderNumber, formatAddress, money, refName, when } from '../lib/format'
import {
  canDeliveryBoySee,
  isActiveOrder,
  isAssignedRider,
  isDeliveryOffer,
  normalizeStatus,
  riderHasActiveRun,
  riderStatusOptions,
  statusesFor,
} from '../lib/orderFlow'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { loadCatalog } from '../store/slices/catalogSlice'
import { claimDelivery, confirmDeliveryOtp, confirmOrderStatus } from '../store/slices/ordersSlice'
import { staffCan } from '../lib/privileges'
import { orderTypeLabel, statusLabel, useI18n } from '../i18n/LanguageContext'
import type { Order, OrderStatus } from '../types'
import { alert, btn, btnGhost, btnSmall, empty, kicker, muted, panel, pill, stack, title } from '../ui'

export function StaffOrderDetailsPage() {
  const { t } = useI18n()
  const { id } = useParams()
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const orders = useAppSelector((state) => state.orders.orders)
  const live = orders.find((order) => order._id === id)
  const lastLiveOrder = useAppSelector((state) => state.orders.lastLiveOrder)
  const busyId = useAppSelector((state) => state.orders.busyId)
  const statusError = useAppSelector((state) => state.orders.error)
  const [order, setOrder] = useState<Order | null>(live && live._id === id ? live : null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(!order)
  const [otp, setOtp] = useState('')
  const rider = staff?.role === 'deliveryboy'
  const lastLiveRef = useRef(lastLiveOrder)

  useEffect(() => {
    lastLiveRef.current = lastLiveOrder
  }, [lastLiveOrder])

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
        if (cancelled) return
        const liveUpdate = lastLiveRef.current
        const next = liveUpdate && liveUpdate._id === profile._id ? { ...profile, ...liveUpdate } : profile
        setOrder(next)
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

  useEffect(() => {
    if (!id || !lastLiveOrder || lastLiveOrder._id !== id) return
    setOrder((current) => ({ ...(current ?? lastLiveOrder), ...lastLiveOrder }))
  }, [lastLiveOrder, id])

  const riderBusy = rider && riderHasActiveRun(orders, staff?._id, order?._id)
  const hidden =
    !order ||
    (rider && !canDeliveryBoySee(order, staff?._id, riderBusy))

  async function onVerify(event: FormEvent) {
    event.preventDefault()
    if (!order) return
    const result = await dispatch(confirmDeliveryOtp({ id: order._id, otp: otp.trim() }))
    if (confirmDeliveryOtp.fulfilled.match(result)) {
      setOrder(result.payload)
      setOtp('')
    }
  }

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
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
      ) : hidden ? (
        <p className={empty}>{t('orderNotFound')}</p>
      ) : order ? (
        <div className={stack}>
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
            {order.deliveryBoy && (
              <p>
                <span className={muted}>{t('deliveryRider')}</span>
                <br />
                {typeof order.deliveryBoy === 'string' ? order.deliveryBoy : order.deliveryBoy.name || t('deliveryRider')}
              </p>
            )}
            {order.cancelReason && <p className={alert}>{order.cancelReason}</p>}
            {rider ? (
              <div className={stack}>
                {isDeliveryOffer(order) && !riderBusy && (
                  <button
                    className={btn}
                    disabled={busyId === order._id}
                    onClick={() => {
                      void dispatch(claimDelivery(order._id)).then((result) => {
                        if (claimDelivery.fulfilled.match(result)) {
                          setOrder(result.payload)
                          return
                        }
                        void fetchOrder(order._id)
                          .then((profile) => setOrder(profile))
                          .catch((reason: unknown) => {
                            setOrder(null)
                            setError(errorMessage(reason))
                          })
                      })
                    }}
                  >
                    {busyId === order._id ? t('acceptingDelivery') : t('acceptDelivery')}
                  </button>
                )}
                {isAssignedRider(order, staff?._id) && (
                  <label className="grid max-w-xs gap-1 text-sm">
                    <span className={muted}>{t('status')}</span>
                    <div className="flex items-center gap-2">
                      <select
                        className="w-full rounded-xl border border-line bg-white px-3 py-2"
                        value={normalizeStatus(order)}
                        disabled={busyId === order._id}
                        onChange={(event) => {
                          void dispatch(confirmOrderStatus({ id: order._id, status: event.target.value as OrderStatus })).then((result) => {
                            if (confirmOrderStatus.fulfilled.match(result)) setOrder(result.payload)
                          })
                        }}
                      >
                        {riderStatusOptions(order).map((item) => (
                          <option key={item} value={item}>
                            {statusLabel(t, item)}
                          </option>
                        ))}
                      </select>
                      {busyId === order._id && <Spinner size="sm" />}
                    </div>
                  </label>
                )}
                {isAssignedRider(order, staff?._id) && order.status === 'delivered' && !order.deliveryOtpVerified && (
                  <form className={stack} onSubmit={onVerify}>
                    <p className={muted}>{t('deliveryOtpLead')}</p>
                    <label className="grid max-w-xs gap-1 text-sm">
                      <span className={muted}>{t('deliveryOtp')}</span>
                      <input
                        className="w-full rounded-xl border border-line bg-white px-3 py-2"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otp}
                        onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder={t('deliveryOtpPlaceholder')}
                        required
                      />
                    </label>
                    <button className={btn} disabled={busyId === order._id || otp.trim().length !== 6}>
                      {busyId === order._id ? t('verifyingOtp') : t('verifyOtp')}
                    </button>
                  </form>
                )}
                {isAssignedRider(order, staff?._id) && order.status === 'delivered' && order.deliveryOtpVerified && (
                  <button
                    className={btn}
                    disabled={busyId === order._id}
                    onClick={() => {
                      void dispatch(confirmOrderStatus({ id: order._id, status: 'completed' })).then((result) => {
                        if (confirmOrderStatus.fulfilled.match(result)) setOrder(result.payload)
                      })
                    }}
                  >
                    {busyId === order._id ? t('updating') : t('markComplete')}
                  </button>
                )}
              </div>
            ) : staffCan(staff, 'orders', 'edit') ? (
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
            ) : null}
          </article>
          {order.orderType === 'delivery' && order.status !== 'cancelled' && (
            <div className="print:hidden">
              <DeliveryMap order={order} />
            </div>
          )}
          {isActiveOrder(order) && (
            <article className={`${panel} ${stack} print:hidden`}>
              <h3 className="font-serif text-2xl font-medium">{t('orderTimeline')}</h3>
              <OrderTimeline order={order} />
            </article>
          )}
          <article className={`${panel} ${stack} print:hidden`}>
            <h3 className="font-serif text-2xl font-medium">{t('items')}</h3>
            <OrderItems items={order.items} detailed />
            <strong className="font-serif text-3xl font-medium">{money(order.subtotal)}</strong>
          </article>
        </div>
      ) : null}
      <BusyOverlay show={Boolean(busyId)} label={t('updatingTicket')} />
    </div>
  )
}
