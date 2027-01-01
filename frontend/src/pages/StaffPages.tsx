import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Field } from '../components/Layout'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { Logo } from '../components/Logo'
import { OrderItems } from '../components/OrderItems'
import { HouseHours } from '../components/HouseHours'
import { AdminSalesPanel } from '../components/SalesCharts'
import { BusyOverlay, ButtonBusy, PageSpinner, Spinner } from '../components/Spinner'
import { displayOrderNumber, money, refName, when } from '../lib/format'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { clearAuthError, logoutStaff, signInStaff } from '../store/slices/authSlice'
import {
  createTable,
  loadCatalog,
  removeTable,
  saveTable,
} from '../store/slices/catalogSlice'
import { claimDelivery, confirmOrderStatus, loadOrders } from '../store/slices/ordersSlice'
import { staffCan } from '../lib/privileges'
import { isStaffSessionActive } from '../lib/session'
import { canDeliveryBoySee, isAssignedRider, isDeliveryOffer, normalizeStatus, riderHasActiveRun, riderStatusOptions, statusesFor } from '../lib/orderFlow'
import { orderTypeLabel, roleCopyKey, roleLabelKey, statusLabel, useI18n } from '../i18n/LanguageContext'
import type { DiningTable, OrderStatus, TableStatus } from '../types'
import {
  alert,
  btn,
  btnDanger,
  btnGhost,
  btnSmall,
  chip,
  control,
  empty,
  grid,
  kicker,
  muted,
  narrow,
  panel,
  pill,
  sheet,
  stack,
  stats,
  title,
} from '../ui'

export function StaffLoginPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { status, error, staff } = useAppSelector((state) => state.auth)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    if (staff && !isStaffSessionActive(staff)) {
      dispatch(logoutStaff())
      return
    }
    if (isStaffSessionActive(staff)) navigate('/staff')
  }, [staff, navigate, dispatch])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const result = await dispatch(signInStaff({ email, password }))
    if (signInStaff.fulfilled.match(result)) navigate('/staff')
  }

  return (
    <div className={narrow}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Logo />
        <LanguageSwitcher />
      </div>
      <p className={kicker}>{t('staffRoles')}</p>
      <h2 className={title}>{t('staffSignIn')}</h2>
      <form className={`${panel} ${stack} mt-4`} onSubmit={onSubmit}>
        <Field label={t('email')}>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </Field>
        <Field label={t('password')}>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </Field>
        {error && <p className={alert}>{error}</p>}
        <button className={btn} disabled={status === 'loading'} onClick={() => dispatch(clearAuthError())}>
          <ButtonBusy busy={status === 'loading'} idle={t('unlockTheFloor')} busyLabel={t('signingIn')} />
        </button>
      </form>
    </div>
  )
}

export function DashboardPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const { menus, categories, tables, status: catalogStatus, error } = useAppSelector((state) => state.catalog)
  const { orders, status: orderStatus } = useAppSelector((state) => state.orders)

  useEffect(() => {
    void dispatch(loadCatalog())
    void dispatch(loadOrders({ page: 1, limit: 6 }))
  }, [dispatch])

  const open = tables.filter((table) => table.status === 'available').length
  const role = staff?.role
  const riderBusy = role === 'deliveryboy' && riderHasActiveRun(orders, staff?._id)
  const visibleOrders = role === 'deliveryboy' ? orders.filter((order) => canDeliveryBoySee(order, staff?._id, riderBusy)) : orders

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>{t(roleLabelKey(role))}</p>
        <h2 className={title}>{t('serviceBoard')}</h2>
        <p className={muted}>{t(roleCopyKey(role))}</p>
      </div>
      {error && <p className={alert}>{error}</p>}
      <HouseHours />
      {catalogStatus === 'loading' && menus.length === 0 && tables.length === 0 ? (
        <PageSpinner label={t('loadingFloor')} />
      ) : (
        <>
      <div className={stats}>
        {staffCan(staff, 'menu') && (
          <div className={panel}><span className={muted}>{t('dishes')}</span><b className="block font-serif text-4xl font-medium">{menus.length}</b></div>
        )}
        {staffCan(staff, 'categories') && (
          <div className={panel}><span className={muted}>{t('categories')}</span><b className="block font-serif text-4xl font-medium">{categories.length}</b></div>
        )}
        {staffCan(staff, 'tables') && (
          <div className={panel}><span className={muted}>{t('openTables')}</span><b className="block font-serif text-4xl font-medium">{open}</b></div>
        )}
        <div className={panel}><span className={muted}>{t('recentTickets')}</span><b className="block font-serif text-4xl font-medium">{visibleOrders.length}</b></div>
      </div>
      <div className="flex flex-wrap gap-3">
        {staffCan(staff, 'ticket') && <Link className={btn} to="/staff/ticket">{t('newTicket')}</Link>}
        {staffCan(staff, 'tables') && <Link className={`${btnGhost} ${btnSmall}`} to="/staff/tables">{t('tables')}</Link>}
        {staffCan(staff, 'orders') && <Link className={`${btnGhost} ${btnSmall}`} to="/staff/orders">{t('orders')}</Link>}
        {staffCan(staff, 'media') && <Link className={`${btnGhost} ${btnSmall}`} to="/staff/media">{t('media')}</Link>}
        {staffCan(staff, 'designs') && <Link className={`${btnGhost} ${btnSmall}`} to="/staff/designs">{t('designStudio')}</Link>}
      </div>
      {staffCan(staff, 'reports') && <AdminSalesPanel refreshKey={orders[0]?._id} />}
      <div className={panel}>
        <h3 className="font-serif text-2xl">{t('latestOrders')}</h3>
        {orderStatus === 'loading' && orders.length === 0 ? (
          <PageSpinner label={t('loadingTickets')} />
        ) : visibleOrders.length === 0 ? (
          <p className={empty}>{t('noTickets')}</p>
        ) : (
          <table className={sheet}>
            <thead>
              <tr><th>{t('when')}</th><th>{t('type')}</th><th>{t('items')}</th><th>{t('total')}</th><th>{t('status')}</th></tr>
            </thead>
            <tbody>
              {visibleOrders.map((order) => (
                <tr key={order._id}>
                  <td>{when(order.createdAt)}</td>
                  <td>{orderTypeLabel(t, order.orderType)}</td>
                  <td><OrderItems items={order.items} /></td>
                  <td>{money(order.subtotal)}</td>
                  <td><span className={pill(order.status)}>{statusLabel(t, order.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
        </>
      )}
    </div>
  )
}

export function TablesPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const { tables, saving, busyId, status, error } = useAppSelector((state) => state.catalog)
  const canCreate = staffCan(staff, 'tables', 'create')
  const canEdit = staffCan(staff, 'tables', 'edit')
  const canDelete = staffCan(staff, 'tables', 'delete')
  const [capacity, setCapacity] = useState('2')
  const [pendingDelete, setPendingDelete] = useState<DiningTable | null>(null)

  useEffect(() => {
    void dispatch(loadCatalog())
  }, [dispatch])

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>{t('room')}</p>
        <h2 className={title}>{t('tables')}</h2>
      </div>
      {error && <p className={alert}>{error}</p>}
      {canCreate && (
      <form
        className={`${panel} flex flex-wrap items-end justify-between gap-3`}
        onSubmit={(event) => {
          event.preventDefault()
          void dispatch(createTable(Number(capacity)))
        }}
      >
        <Field label={t('seats')}>
          <input type="number" min="1" value={capacity} onChange={(event) => setCapacity(event.target.value)} />
        </Field>
        <button className={btn} disabled={saving}>
          <ButtonBusy busy={saving && !busyId} idle={t('addTable')} busyLabel={t('adding')} />
        </button>
      </form>
      )}
      {status === 'loading' && tables.length === 0 ? (
        <PageSpinner label={t('loadingTables')} />
      ) : tables.length === 0 ? (
        <p className={empty}>{t('noTablesYet')}</p>
      ) : (
        <div className={grid}>
          {tables.map((table) => (
            <TableCard key={table._id} table={table} canEdit={canEdit} canDelete={canDelete} onRemove={() => setPendingDelete(table)} />
          ))}
        </div>
      )}
      <BusyOverlay show={saving} label={busyId ? t('updating') : t('saving')} />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={t('confirmDelete')}
        message={t('confirmDeleteNamed', { name: pendingDelete ? String(pendingDelete.tableNumber) : '' })}
        confirmLabel={t('remove')}
        busy={saving}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return
          void dispatch(removeTable(pendingDelete._id)).then((result) => {
            if (removeTable.fulfilled.match(result)) setPendingDelete(null)
          })
        }}
      />
    </div>
  )
}

function TableCard({
  table,
  canEdit,
  canDelete,
  onRemove,
}: {
  table: DiningTable
  canEdit: boolean
  canDelete: boolean
  onRemove: () => void
}) {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const { saving, busyId } = useAppSelector((state) => state.catalog)
  const rowBusy = saving && busyId === table._id
  return (
    <article className={`${panel} ${stack}`}>
      <div className="flex items-center justify-between gap-3">
        <strong>{table.tableNumber}</strong>
        <span className={pill(table.status)}>{statusLabel(t, table.status)}</span>
      </div>
      <p className={muted}>{t('seatsLabel', { count: table.capacity })}</p>
      <div className="flex items-center gap-2">
        <select
          className={control}
          value={table.status}
          disabled={saving || !canEdit}
          onChange={(event) =>
            dispatch(saveTable({ id: table._id, body: { status: event.target.value as TableStatus } }))
          }
        >
          <option value="available">{t('available')}</option>
          <option value="occupied">{t('occupied')}</option>
          <option value="reserved">{t('reserved')}</option>
          <option value="out_of_service">{t('outOfService')}</option>
        </select>
        {rowBusy && <Spinner size="sm" />}
      </div>
      {canDelete && (
      <button className={`${btnDanger} w-fit`} disabled={saving} onClick={onRemove}>
        {rowBusy ? <Spinner size="sm" /> : null}
        {t('remove')}
      </button>
      )}
    </article>
  )
}

const ORDER_STATUSES: OrderStatus[] = ['pending', 'preparing', 'ready', 'served', 'dispatch', 'delivered', 'completed', 'cancelled']

function localDateKey(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function orderMatches(
  order: { _id: string; orderNumber: string; status: OrderStatus; createdAt?: string },
  query: string,
  statusFilter: string,
  dateFilter: string,
) {
  const needle = query.trim().toLowerCase()
  const matchesId = !needle || order.orderNumber.toLowerCase().includes(needle) || order._id.toLowerCase().includes(needle)
  const matchesStatus = statusFilter === 'all' || order.status === statusFilter
  const matchesDate = !dateFilter || localDateKey(order.createdAt) === dateFilter
  return matchesId && matchesStatus && matchesDate
}

export function StaffOrdersPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const { orders, pagination, status, busyId, error } = useAppSelector((state) => state.orders)
  const staff = useAppSelector((state) => state.auth.staff)
  const page = pagination?.currentPage ?? 1
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const rider = staff?.role === 'deliveryboy'
  const riderBusy = rider && riderHasActiveRun(orders, staff?._id)
  const visible = orders.filter(
    (order) =>
      (staff?.role !== 'deliveryboy' || canDeliveryBoySee(order, staff?._id, riderBusy)) &&
      orderMatches(order, search, statusFilter, dateFilter),
  )

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    void dispatch(loadOrders({
      page: 1,
      limit: 10,
      q: search || undefined,
      status: statusFilter === 'all' ? undefined : statusFilter,
      date: dateFilter || undefined,
      tzOffset: dateFilter ? new Date().getTimezoneOffset() : undefined,
    }))
  }, [dispatch, search, statusFilter, dateFilter])

  function loadPage(nextPage: number) {
    void dispatch(loadOrders({
      page: nextPage,
      limit: 10,
      q: search || undefined,
      status: statusFilter === 'all' ? undefined : statusFilter,
      date: dateFilter || undefined,
      tzOffset: dateFilter ? new Date().getTimezoneOffset() : undefined,
    }))
  }

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={kicker}>{t('pass')}</p>
          <h2 className={title}>{t('orders')}</h2>
          <p className={muted}>{rider ? (riderBusy ? t('riderBusyLead') : t('deliveryOfferLead')) : t('statusConfirm')}</p>
        </div>
        <div className="flex items-center gap-3">
          <button className={`${btnGhost} ${btnSmall}`} disabled={page <= 1} onClick={() => loadPage(page - 1)}>{t('prev')}</button>
          <span>{page} / {pagination?.totalPages || 1}</span>
          <button
            className={`${btnGhost} ${btnSmall}`}
            disabled={page >= (pagination?.totalPages || 1)}
            onClick={() => loadPage(page + 1)}
          >
            {t('next')}
          </button>
        </div>
      </div>
      <div className={`${panel} ${stack}`}>
        <div className="grid gap-3 md:grid-cols-[1fr_14rem]">
          <label className="grid gap-1 text-sm">
            <span className={muted}>{t('searchByOrderId')}</span>
            <input
              className={control}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('orderIdPlaceholder')}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className={muted}>{t('date')}</span>
            <input
              className={control}
              type="date"
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value)}
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chip(statusFilter === 'all')} onClick={() => setStatusFilter('all')}>
            {t('all')}
          </button>
          {ORDER_STATUSES.map((item) => (
            <button
              key={item}
              type="button"
              className={chip(statusFilter === item)}
              onClick={() => setStatusFilter(item)}
            >
              {statusLabel(t, item)}
            </button>
          ))}
        </div>
      </div>
      {error && <p className={alert}>{error}</p>}
      {status === 'loading' && orders.length === 0 ? (
        <PageSpinner label={t('loadingTickets')} />
      ) : status !== 'loading' && visible.length === 0 ? (
        <p className={empty}>{t('noTicketsMatch')}</p>
      ) : (
      <div className={panel}>
        <table className={sheet}>
          <thead>
            <tr><th>{t('number')}</th><th>{t('when')}</th><th>{t('guest')}</th><th>{t('table')}</th><th>{t('type')}</th><th>{t('total')}</th><th>{t('status')}</th><th></th></tr>
          </thead>
          <tbody>
            {visible.map((order) => (
              <tr key={order._id}>
                <td className="whitespace-nowrap" title={order.orderNumber}>{displayOrderNumber(order.orderNumber)}</td>
                <td>{when(order.createdAt)}</td>
                <td>
                  {order.guestName || refName(order.customer)}
                  {order.guestPhone && <div className={muted}>{order.guestPhone}</div>}
                  {order.deliveryAddress?.line1 && <div className={muted}>{order.deliveryAddress.line1}, {order.deliveryAddress.city}</div>}
                </td>
                <td>{refName(order.table, '—')}</td>
                <td>{orderTypeLabel(t, order.orderType)}</td>
                <td>{money(order.subtotal)}</td>
                <td>
                  <div className="flex items-center gap-2">
                    <span className={pill(normalizeStatus(order))}>{statusLabel(t, normalizeStatus(order))}</span>
                    {rider ? (
                      isDeliveryOffer(order) ? (
                        <button
                          className={`${btn} ${btnSmall}`}
                          disabled={busyId === order._id}
                          onClick={() => dispatch(claimDelivery(order._id))}
                        >
                          {busyId === order._id ? t('acceptingDelivery') : t('acceptDelivery')}
                        </button>
                      ) : isAssignedRider(order, staff?._id) ? (
                        <select
                          className="rounded-xl border border-line bg-white px-2 py-1.5 text-sm"
                          value={normalizeStatus(order)}
                          disabled={busyId === order._id}
                          onChange={(event) =>
                            dispatch(confirmOrderStatus({ id: order._id, status: event.target.value as OrderStatus }))
                          }
                        >
                          {riderStatusOptions(order).map((item) => (
                            <option key={item} value={item}>
                              {statusLabel(t, item)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={muted}>{t('deliveryYours')}</span>
                      )
                    ) : staffCan(staff, 'orders', 'edit') ? (
                      <select
                        className="rounded-xl border border-line bg-white px-2 py-1.5 text-sm"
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
                    ) : null}
                    {busyId === order._id && !rider && <Spinner size="sm" />}
                  </div>
                </td>
                <td>
                  <Link
                    to={`/staff/orders/${order._id}`}
                    aria-label={t('viewOrderNamed', { number: order.orderNumber })}
                    title={t('viewOrder')}
                    className="grid size-9 cursor-pointer place-items-center rounded-full border border-line bg-transparent text-ink"
                  >
                    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
                      <circle cx="12" cy="12" r="2.6" />
                    </svg>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      <BusyOverlay show={Boolean(busyId)} label={t('updatingTicket')} />
    </div>
  )
}

