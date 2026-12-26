import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { registerCustomer } from '../api/auth'
import { errorMessage } from '../api/client'
import { Field } from '../components/Layout'
import { Logo } from '../components/Logo'
import { OrderItems } from '../components/OrderItems'
import { ButtonBusy, PageSpinner } from '../components/Spinner'
import { formatAddress, money, refName, when } from '../lib/format'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { clearAuthError, signInCustomer } from '../store/slices/authSlice'
import { loadCatalog } from '../store/slices/catalogSlice'
import { loadOrders } from '../store/slices/ordersSlice'
import { guestPaths } from '../lib/guestPaths'
import { alert, btn, empty, kicker, muted, narrow, ok, page, panel, pill, stack, title } from '../ui'

function nextPath(value: string | null, fallback: string) {
  if (value && value.startsWith('/') && !value.startsWith('//')) return value
  return fallback
}

export function CustomerLoginPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = nextPath(params.get('next'), '/guest')
  const { status, error } = useAppSelector((state) => state.auth)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const result = await dispatch(signInCustomer({ email, password }))
    if (signInCustomer.fulfilled.match(result)) navigate(next)
  }

  return (
    <div className={narrow}>
      <Logo className="mb-4" />
      <p className={kicker}>Guests</p>
      <h2 className={title}>Sign in</h2>
      <form className={`${panel} ${stack} mt-4`} onSubmit={onSubmit}>
        <Field label="Email">
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </Field>
        <Field label="Password">
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </Field>
        {error && <p className={alert}>{error}</p>}
        <button className={btn} disabled={status === 'loading'}>
          <ButtonBusy busy={status === 'loading'} idle="Enter" busyLabel="Signing in…" />
        </button>
        <Link to={`/register?next=${encodeURIComponent(next)}`} onClick={() => dispatch(clearAuthError())}>Create a guest profile</Link>
      </form>
    </div>
  )
}

export function RegisterPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = nextPath(params.get('next'), '/guest')
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function set(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await registerCustomer(form)
      const result = await dispatch(signInCustomer({ email: form.email, password: form.password }))
      if (signInCustomer.fulfilled.match(result)) navigate(next)
      else setError('Profile saved, but sign-in did not complete.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className={narrow}>
      <Logo className="mb-4" />
      <p className={kicker}>First visit</p>
      <h2 className={title}>Guest profile</h2>
      <form className={`${panel} ${stack} mt-4`} onSubmit={onSubmit}>
        <Field label="Name"><input value={form.name} onChange={(event) => set('name', event.target.value)} required /></Field>
        <Field label="Phone"><input value={form.phone} onChange={(event) => set('phone', event.target.value)} required /></Field>
        <Field label="Email"><input type="email" value={form.email} onChange={(event) => set('email', event.target.value)} required /></Field>
        <Field label="Password"><input type="password" value={form.password} onChange={(event) => set('password', event.target.value)} required /></Field>
        {error && <p className={alert}>{error}</p>}
        <button className={btn} disabled={pending}>
          <ButtonBusy busy={pending} idle="Create profile" busyLabel="Saving…" />
        </button>
        <Link to={`/login?next=${encodeURIComponent(next)}`}>Already have a profile</Link>
      </form>
    </div>
  )
}

export function AccountPage() {
  const customer = useAppSelector((state) => state.auth.customer)

  if (!customer) {
    return (
      <div className={narrow}>
        <p className={kicker}>Guests</p>
        <h2 className={title}>Your profile</h2>
        <p className="mt-4">
          <Link to="/login">Sign in</Link> to see the guest profile saved at login.
        </p>
      </div>
    )
  }

  return (
    <div className={narrow}>
      <Logo className="mb-4" />
      <p className={kicker}>Guests</p>
      <h2 className={title}>{customer.name}</h2>
      <div className={`${panel} ${stack} mt-4`}>
        <p><span className={muted}>Email</span><br />{customer.email || '—'}</p>
        <p><span className={muted}>Phone</span><br />{customer.phone || '—'}</p>
        <p><span className={muted}>Loyalty points</span><br />{customer.loyaltyPoints ?? 0}</p>
        <Link to="/guest">Open dashboard</Link>
      </div>
    </div>
  )
}

export function OrdersPage() {
  const dispatch = useAppDispatch()
  const customer = useAppSelector((state) => state.auth.customer)
  const { orders, status, error, lastPlaced } = useAppSelector((state) => state.orders)
  const paths = guestPaths(Boolean(customer))

  useEffect(() => {
    void dispatch(loadCatalog())
    void dispatch(loadOrders({ page: 1, limit: 40 }))
  }, [dispatch])

  const mine = orders.filter((order) => {
    if (!customer) return lastPlaced?._id === order._id
    const owner = typeof order.customer === 'string' ? order.customer : order.customer?._id
    return owner === customer._id || lastPlaced?._id === order._id
  })
  const shown = customer || lastPlaced ? mine : []

  return (
    <div className={page}>
      <p className={kicker}>Tickets</p>
      <h2 className={title}>Orders</h2>
      {lastPlaced && (
        <p className={ok}>
          Ticket {lastPlaced.orderNumber} is {lastPlaced.status}. Status updates live from the kitchen.
        </p>
      )}
      {error && <p className={`${alert} mt-4`}>{error}</p>}
      {status === 'loading' && shown.length === 0 && <PageSpinner label="Checking the pass…" />}
      {!customer && !lastPlaced && (
        <p className={empty}>Sign in with a registered guest profile to see your tickets and place an online order.</p>
      )}
      <div className={`${stack} mt-4`}>
        {shown.map((order) => (
          <article className={`${panel} ${stack}`} key={order._id}>
            <div className="flex items-center justify-between gap-3">
              <strong>{order.orderNumber}</strong>
              <span className={pill(order.status)}>{order.status}</span>
            </div>
            <p className={muted}>{when(order.createdAt)} · {order.orderType} · {refName(order.table, 'No table')}</p>
            {order.deliveryAddress?.line1 && <p>{formatAddress(order.deliveryAddress)}</p>}
            {order.guestPhone && <p className={muted}>{order.guestName} · {order.guestPhone}</p>}
            <OrderItems items={order.items} />
            <div className="flex items-center justify-between gap-3">
              <strong>{money(order.subtotal)}</strong>
              <Link className="text-sm" to={paths.order(order._id)}>
                View details
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
