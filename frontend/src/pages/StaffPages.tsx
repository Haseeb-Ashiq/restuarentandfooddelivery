import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Field } from '../components/Layout'
import { Logo } from '../components/Logo'
import { OrderItems } from '../components/OrderItems'
import { AdminSalesPanel } from '../components/SalesCharts'
import { BusyOverlay, ButtonBusy, PageSpinner, Spinner } from '../components/Spinner'
import { money, refName, when } from '../lib/format'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { clearAuthError, signInStaff } from '../store/slices/authSlice'
import {
  createTable,
  loadCatalog,
  removeTable,
  saveTable,
} from '../store/slices/catalogSlice'
import { confirmOrderStatus, loadOrders } from '../store/slices/ordersSlice'
import { clearPeopleError, loadCustomers, removeCustomer } from '../store/slices/peopleSlice'
import { canAccess, isStaffRole, roleHomeCopy, roleLabel } from '../lib/roles'
import { normalizeStatus, statusesFor } from '../lib/orderFlow'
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
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { status, error, staff } = useAppSelector((state) => state.auth)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    if (staff?.token && isStaffRole(staff.role)) navigate('/staff')
  }, [staff, navigate])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const result = await dispatch(signInStaff({ email, password }))
    if (signInStaff.fulfilled.match(result)) navigate('/staff')
  }

  return (
    <div className={narrow}>
      <Logo className="mb-4" />
      <p className={kicker}>Admin, manager, waiter, cashier</p>
      <h2 className={title}>Staff sign in</h2>
      <form className={`${panel} ${stack} mt-4`} onSubmit={onSubmit}>
        <Field label="Email">
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </Field>
        <Field label="Password">
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </Field>
        {error && <p className={alert}>{error}</p>}
        <button className={btn} disabled={status === 'loading'} onClick={() => dispatch(clearAuthError())}>
          <ButtonBusy busy={status === 'loading'} idle="Unlock the floor" busyLabel="Signing in…" />
        </button>
      </form>
    </div>
  )
}

export function DashboardPage() {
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

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>{roleLabel(role)}</p>
        <h2 className={title}>Service board</h2>
        <p className={muted}>{roleHomeCopy(role)}</p>
      </div>
      {error && <p className={alert}>{error}</p>}
      {catalogStatus === 'loading' && menus.length === 0 && tables.length === 0 ? (
        <PageSpinner label="Loading the floor…" />
      ) : (
        <>
      <div className={stats}>
        {canAccess(role, 'menu') && (
          <div className={panel}><span className={muted}>Dishes</span><b className="block font-serif text-4xl font-medium">{menus.length}</b></div>
        )}
        {canAccess(role, 'categories') && (
          <div className={panel}><span className={muted}>Categories</span><b className="block font-serif text-4xl font-medium">{categories.length}</b></div>
        )}
        {canAccess(role, 'tables') && (
          <div className={panel}><span className={muted}>Open tables</span><b className="block font-serif text-4xl font-medium">{open}</b></div>
        )}
        <div className={panel}><span className={muted}>Recent tickets</span><b className="block font-serif text-4xl font-medium">{orders.length}</b></div>
      </div>
      <div className="flex flex-wrap gap-3">
        {canAccess(role, 'ticket') && <Link className={btn} to="/staff/ticket">New ticket</Link>}
        {canAccess(role, 'tables') && <Link className={`${btnGhost} ${btnSmall}`} to="/staff/tables">Tables</Link>}
        {canAccess(role, 'orders') && <Link className={`${btnGhost} ${btnSmall}`} to="/staff/orders">Orders</Link>}
      </div>
      {role === 'admin' && <AdminSalesPanel refreshKey={orders[0]?._id} />}
      <div className={panel}>
        <h3 className="font-serif text-2xl">Latest orders</h3>
        {orderStatus === 'loading' && orders.length === 0 ? (
          <PageSpinner label="Loading tickets…" />
        ) : orders.length === 0 ? (
          <p className={empty}>No tickets yet.</p>
        ) : (
          <table className={sheet}>
            <thead>
              <tr><th>When</th><th>Type</th><th>Items</th><th>Total</th><th>Status</th></tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order._id}>
                  <td>{when(order.createdAt)}</td>
                  <td>{order.orderType}</td>
                  <td><OrderItems items={order.items} /></td>
                  <td>{money(order.subtotal)}</td>
                  <td><span className={pill(order.status)}>{order.status}</span></td>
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
  const dispatch = useAppDispatch()
  const { tables, saving, busyId, status, error } = useAppSelector((state) => state.catalog)
  const [capacity, setCapacity] = useState('2')

  useEffect(() => {
    void dispatch(loadCatalog())
  }, [dispatch])

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>Room</p>
        <h2 className={title}>Tables</h2>
      </div>
      {error && <p className={alert}>{error}</p>}
      <form
        className={`${panel} flex flex-wrap items-end justify-between gap-3`}
        onSubmit={(event) => {
          event.preventDefault()
          void dispatch(createTable(Number(capacity)))
        }}
      >
        <Field label="Seats">
          <input type="number" min="1" value={capacity} onChange={(event) => setCapacity(event.target.value)} />
        </Field>
        <button className={btn} disabled={saving}>
          <ButtonBusy busy={saving && !busyId} idle="Add table" busyLabel="Adding…" />
        </button>
      </form>
      {status === 'loading' && tables.length === 0 ? (
        <PageSpinner label="Loading tables…" />
      ) : tables.length === 0 ? (
        <p className={empty}>No tables yet. Add the first table.</p>
      ) : (
        <div className={grid}>
          {tables.map((table) => (
            <TableCard key={table._id} table={table} />
          ))}
        </div>
      )}
      <BusyOverlay show={saving} label={busyId ? 'Updating…' : 'Saving…'} />
    </div>
  )
}

function TableCard({ table }: { table: DiningTable }) {
  const dispatch = useAppDispatch()
  const { saving, busyId } = useAppSelector((state) => state.catalog)
  const rowBusy = saving && busyId === table._id
  return (
    <article className={`${panel} ${stack}`}>
      <div className="flex items-center justify-between gap-3">
        <strong>{table.tableNumber}</strong>
        <span className={pill(table.status)}>{table.status.replaceAll('_', ' ')}</span>
      </div>
      <p className={muted}>Seats {table.capacity}</p>
      <div className="flex items-center gap-2">
        <select
          className={control}
          value={table.status}
          disabled={saving}
          onChange={(event) =>
            dispatch(saveTable({ id: table._id, body: { status: event.target.value as TableStatus } }))
          }
        >
          <option value="available">available</option>
          <option value="occupied">occupied</option>
          <option value="reserved">reserved</option>
          <option value="out_of_service">out of service</option>
        </select>
        {rowBusy && <Spinner size="sm" />}
      </div>
      <button className={`${btnDanger} w-fit`} disabled={saving} onClick={() => dispatch(removeTable(table._id))}>
        {rowBusy ? <Spinner size="sm" /> : null}
        Remove
      </button>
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
  const dispatch = useAppDispatch()
  const { orders, pagination, status, busyId, error } = useAppSelector((state) => state.orders)
  const page = pagination?.currentPage ?? 1
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const visible = orders.filter((order) => orderMatches(order, search, statusFilter, dateFilter))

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
          <p className={kicker}>Pass</p>
          <h2 className={title}>Orders</h2>
          <p className={muted}>Change a status to confirm it. Other screens update live.</p>
        </div>
        <div className="flex items-center gap-3">
          <button className={`${btnGhost} ${btnSmall}`} disabled={page <= 1} onClick={() => loadPage(page - 1)}>Prev</button>
          <span>{page} / {pagination?.totalPages || 1}</span>
          <button
            className={`${btnGhost} ${btnSmall}`}
            disabled={page >= (pagination?.totalPages || 1)}
            onClick={() => loadPage(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
      <div className={`${panel} ${stack}`}>
        <div className="grid gap-3 md:grid-cols-[1fr_14rem]">
          <label className="grid gap-1 text-sm">
            <span className={muted}>Search by order id</span>
            <input
              className={control}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Order id or number"
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className={muted}>Date</span>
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
            All
          </button>
          {ORDER_STATUSES.map((item) => (
            <button
              key={item}
              type="button"
              className={chip(statusFilter === item)}
              onClick={() => setStatusFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      {error && <p className={alert}>{error}</p>}
      {status === 'loading' && orders.length === 0 ? (
        <PageSpinner label="Loading tickets…" />
      ) : status !== 'loading' && visible.length === 0 ? (
        <p className={empty}>No tickets match that search, date, or status.</p>
      ) : (
      <div className={panel}>
        <table className={sheet}>
          <thead>
            <tr><th>Number</th><th>When</th><th>Guest</th><th>Table</th><th>Type</th><th>Total</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {visible.map((order) => (
              <tr key={order._id}>
                <td title={order.orderNumber}>{order.orderNumber.slice(0, 8)}</td>
                <td>{when(order.createdAt)}</td>
                <td>
                  {order.guestName || refName(order.customer)}
                  {order.guestPhone && <div className={muted}>{order.guestPhone}</div>}
                  {order.deliveryAddress?.line1 && <div className={muted}>{order.deliveryAddress.line1}, {order.deliveryAddress.city}</div>}
                </td>
                <td>{refName(order.table, '—')}</td>
                <td>{order.orderType}</td>
                <td>{money(order.subtotal)}</td>
                <td>
                  <div className="flex items-center gap-2">
                    <span className={pill(normalizeStatus(order))}>{normalizeStatus(order)}</span>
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
                          {item}
                        </option>
                      ))}
                    </select>
                    {busyId === order._id && <Spinner size="sm" />}
                  </div>
                </td>
                <td>
                  <Link
                    to={`/staff/orders/${order._id}`}
                    aria-label={`View order ${order.orderNumber}`}
                    title="View order"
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
      <BusyOverlay show={Boolean(busyId)} label="Updating ticket…" />
    </div>
  )
}

export function CustomersPage() {
  const dispatch = useAppDispatch()
  const { customers, status, saving, busyId, error } = useAppSelector((state) => state.people)

  useEffect(() => {
    void dispatch(loadCustomers())
  }, [dispatch])

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>Book</p>
        <h2 className={title}>Guests</h2>
      </div>
      {error && (
        <p className={alert}>
          {error} <button className={`${btnGhost} ${btnSmall}`} onClick={() => dispatch(clearPeopleError())}>Dismiss</button>
        </p>
      )}
      {status === 'loading' && customers.length === 0 ? (
        <PageSpinner label="Loading guests…" />
      ) : (
      <div className={panel}>
        <table className={sheet}>
          <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Points</th><th></th></tr></thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={customer._id}>
                <td>{customer.name}</td>
                <td>{customer.phone}</td>
                <td>{customer.email}</td>
                <td>{customer.loyaltyPoints ?? 0}</td>
                <td>
                  <button className={btnDanger} disabled={saving} onClick={() => dispatch(removeCustomer(customer._id))}>
                    {busyId === customer._id ? <Spinner size="sm" /> : null}
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      <BusyOverlay show={saving} label="Deleting guest…" />
    </div>
  )
}
