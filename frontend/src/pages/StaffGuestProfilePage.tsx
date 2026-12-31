import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fetchStaffCustomer } from '../api/auth'
import { errorMessage } from '../api/client'
import { fetchAllCustomerOrders } from '../api/restaurant'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { OrderItems } from '../components/OrderItems'
import { BusyOverlay, PageSpinner } from '../components/Spinner'
import { displayOrderNumber, formatAddress, mediaUrl, money, refName, when } from '../lib/format'
import { dishReviews, reviewCustomerId, reviewRating } from '../lib/reviews'
import { staffCan } from '../lib/privileges'
import { normalizeStatus } from '../lib/orderFlow'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { loadCatalog } from '../store/slices/catalogSlice'
import { removeCustomer } from '../store/slices/peopleSlice'
import { orderTypeLabel, statusLabel, useI18n } from '../i18n/LanguageContext'
import type { Customer, Order } from '../types'
import { alert, btnDanger, btnGhost, btnSmall, empty, kicker, muted, panel, pill, stack, stats, title } from '../ui'

function ProfilePhoto({ customer }: { customer: Customer }) {
  const photo = mediaUrl(customer.image?.url)
  const [failed, setFailed] = useState(false)
  const frame = 'size-40 shrink-0 overflow-hidden rounded-full border border-line sm:size-48'

  if (!photo || failed) {
    return (
      <div className={`${frame} grid place-items-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-5xl text-ink-soft`}>
        {customer.name.slice(0, 1)}
      </div>
    )
  }

  return (
    <img
      className={`${frame} bg-[#efe2d0] object-cover object-center`}
      src={photo}
      alt={customer.name}
      onError={() => setFailed(true)}
    />
  )
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="tracking-[0.12em] text-ember-deep" aria-label={`${rating} / 5`}>
      {'★★★★★'.slice(0, rating)}
      <span className="text-line">{'★★★★★'.slice(rating)}</span>
    </span>
  )
}

export function StaffGuestProfilePage() {
  const { t } = useI18n()
  const { id } = useParams()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const saving = useAppSelector((state) => state.people.saving)
  const menus = useAppSelector((state) => state.catalog.menus)
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    void dispatch(loadCatalog())
  }, [dispatch])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    void Promise.all([fetchStaffCustomer(id), fetchAllCustomerOrders(id)])
      .then(([profile, result]) => {
        if (cancelled) return
        setCustomer(profile)
        setOrders(result.orders)
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setCustomer(null)
          setOrders([])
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

  const guestReviews = useMemo(() => {
    if (!customer?._id) return []
    return menus.flatMap((menu) =>
      dishReviews(menu)
        .filter((review) => reviewCustomerId(review) === customer._id)
        .map((review, index) => ({
          id: review._id ?? `${menu._id}-${index}`,
          dish: menu.name,
          body: review.review ?? '',
          rating: reviewRating(review),
        })),
    )
  }, [customer?._id, menus])

  const totals = useMemo(() => {
    const spent = orders
      .filter((order) => normalizeStatus(order) !== 'cancelled')
      .reduce((sum, order) => sum + (Number(order.subtotal) || 0), 0)
    const average =
      guestReviews.length === 0
        ? 0
        : guestReviews.reduce((sum, review) => sum + review.rating, 0) / guestReviews.length
    return { spent, average }
  }, [orders, guestReviews])

  async function onDelete() {
    if (!customer) return
    const result = await dispatch(removeCustomer(customer._id))
    if (removeCustomer.fulfilled.match(result)) {
      setConfirmDelete(false)
      navigate('/staff/customers')
    }
  }

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>{t('book')}</p>
          <h2 className={title}>{t('guestProfile')}</h2>
        </div>
        <Link className={`${btnGhost} ${btnSmall}`} to="/staff/customers">
          {t('backToGuests')}
        </Link>
      </div>
      {error && <p className={alert}>{error}</p>}
      {loading ? (
        <PageSpinner label={t('loadingProfile')} />
      ) : !customer ? (
        error ? null : <p className={empty}>{t('guestMissing')}</p>
      ) : (
        <div className={stack}>
          <article className={`${panel} grid gap-6`}>
            <div className="flex flex-wrap items-center gap-5">
              <ProfilePhoto customer={customer} />
              <div className="min-w-0">
                <h3 className="font-serif text-3xl font-medium">{customer.name}</h3>
                <p className={`${muted} mt-1`}>{customer.email || '—'}</p>
                <p className={`${muted}`}>{customer.phone || '—'}</p>
              </div>
            </div>
            <div className={stats}>
              <div>
                <p className={`${muted} text-sm`}>{t('loyaltyPoints')}</p>
                <p className="font-serif text-3xl font-medium">{customer.loyaltyPoints ?? 0}</p>
              </div>
              <div>
                <p className={`${muted} text-sm`}>{t('orderCount')}</p>
                <p className="font-serif text-3xl font-medium">{orders.length}</p>
              </div>
              <div>
                <p className={`${muted} text-sm`}>{t('totalSpent')}</p>
                <p className="font-serif text-3xl font-medium">{money(totals.spent)}</p>
              </div>
              <div>
                <p className={`${muted} text-sm`}>{t('averageRating')}</p>
                <p className="font-serif text-3xl font-medium">{totals.average.toFixed(1)}</p>
              </div>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className={`${muted} text-sm`}>{t('phone')}</dt>
                <dd>{customer.phone || '—'}</dd>
              </div>
              <div>
                <dt className={`${muted} text-sm`}>{t('email')}</dt>
                <dd className="break-all">{customer.email || '—'}</dd>
              </div>
              <div>
                <dt className={`${muted} text-sm`}>{t('joined')}</dt>
                <dd>{when(customer.createdAt)}</dd>
              </div>
              <div>
                <dt className={`${muted} text-sm`}>{t('lastUpdated')}</dt>
                <dd>{when(customer.updatedAt)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className={`${muted} text-sm`}>{t('notes')}</dt>
                <dd>{customer.notes?.trim() ? customer.notes : t('guestNotesEmpty')}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className={`${muted} text-sm`}>{t('profileId')}</dt>
                <dd className="break-all">{customer._id}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-2">
              {staffCan(staff, 'messages') && (
                <Link className={`${btnGhost} ${btnSmall}`} to={`/staff/messages?guest=${customer._id}`}>
                  {t('openGuestMessages')}
                </Link>
              )}
              {staffCan(staff, 'guests', 'delete') && (
              <button className={btnDanger} type="button" disabled={saving} onClick={() => setConfirmDelete(true)}>
                {t('delete')}
              </button>
              )}
            </div>
          </article>

          <section className={`${panel} ${stack}`}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h3 className="font-serif text-2xl font-medium">{t('guestOrders')}</h3>
              <p className={`${muted} text-sm`}>{orders.length}</p>
            </div>
            {orders.length === 0 ? (
              <p className={empty}>{t('noOrdersYet')}</p>
            ) : (
              orders.map((order) => (
                <article className="grid gap-3 border-b border-line pb-4 last:border-0 last:pb-0" key={order._id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <strong>{displayOrderNumber(order.orderNumber)}</strong>
                      <p className={`${muted} text-sm`}>
                        {when(order.createdAt)} · {orderTypeLabel(t, order.orderType)} · {refName(order.table, t('noTable'))}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className={pill(normalizeStatus(order))}>{statusLabel(t, normalizeStatus(order))}</span>
                      <strong>{money(order.subtotal)}</strong>
                      {staffCan(staff, 'orders') && (
                        <Link to={`/staff/orders/${order._id}`}>{t('view')}</Link>
                      )}
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <p>
                      <span className={muted}>{t('guest')}</span>
                      <br />
                      {order.guestName || customer.name}
                    </p>
                    <p>
                      <span className={muted}>{t('phone')}</span>
                      <br />
                      {order.guestPhone || customer.phone || '—'}
                    </p>
                  </div>
                  {order.deliveryAddress?.line1 && (
                    <p>
                      <span className={muted}>{t('deliveryAddress')}</span>
                      <br />
                      {formatAddress(order.deliveryAddress)}
                    </p>
                  )}
                  {order.cancelReason && <p className={alert}>{order.cancelReason}</p>}
                  <OrderItems items={order.items} detailed />
                </article>
              ))
            )}
          </section>

          <section className={`${panel} ${stack}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-2xl font-medium">{t('guestReviews')}</h3>
                <p className={`${muted} mt-1 text-sm`}>{t('guestReviewsLiveLead')}</p>
              </div>
            </div>
            {guestReviews.length === 0 ? (
              <p className={empty}>{t('noGuestReviews')}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-end gap-4">
                  <div>
                    <p className={`${muted} text-sm`}>{t('averageRating')}</p>
                    <p className="font-serif text-4xl font-medium">{totals.average.toFixed(1)}</p>
                  </div>
                  <div>
                    <Stars rating={Math.round(totals.average)} />
                    <p className={`${muted} text-sm`}>{t('reviewCount', { count: guestReviews.length })}</p>
                  </div>
                </div>
                <div className="grid gap-3">
                  {guestReviews.map((review) => (
                    <article className="rounded-2xl border border-line bg-cream/60 p-4" key={review.id}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong>{review.dish}</strong>
                        <Stars rating={Math.round(review.rating)} />
                      </div>
                      <p className="mt-2">{review.body}</p>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}
      <BusyOverlay show={saving} label={t('deletingGuest')} />
      <ConfirmDialog
        open={confirmDelete}
        title={t('confirmDelete')}
        message={t('confirmDeleteNamed', { name: customer?.name ?? '' })}
        busy={saving}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void onDelete()}
      />
    </div>
  )
}
