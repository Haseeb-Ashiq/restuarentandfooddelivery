import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { fetchCustomer, fetchGuestMessages, sendGuestMessage, updateCustomer } from '../api/auth'
import { socket } from '../lib/socket'
import { errorMessage } from '../api/client'
import { Field } from '../components/Layout'
import { BusyOverlay, ButtonBusy, PageSpinner } from '../components/Spinner'
import { mediaUrl, money, when } from '../lib/format'
import { markGuestNotesRead, pushGuestOrderNote, readGuestNotes } from '../lib/guestNotes'
import { isActiveOrder, normalizeStatus } from '../lib/orderFlow'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { setCustomer } from '../store/slices/authSlice'
import { loadCatalog } from '../store/slices/catalogSlice'
import { loadOrders } from '../store/slices/ordersSlice'
import type { Customer, GuestMessage, GuestNotification } from '../types'
import { alert, btn, chatBox, chatBubble, chatMeta, chatScroll, empty, kicker, muted, ok, panel, pill, stack, stats, title } from '../ui'

function GuestPhoto({ customer, className }: { customer: Customer; className: string }) {
  const photo = mediaUrl(customer.image?.url)
  const [failed, setFailed] = useState(false)
  if (!photo || failed) {
    return (
      <div className={`${className} grid place-items-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-4xl text-ink-soft`}>
        {customer.name.slice(0, 1)}
      </div>
    )
  }
  return (
    <img
      className={`${className} bg-[#efe2d0] object-cover object-center`}
      src={photo}
      alt={customer.name}
      onError={() => setFailed(true)}
    />
  )
}

function ownerId(order: { customer?: string | { _id?: string } }) {
  return typeof order.customer === 'string' ? order.customer : order.customer?._id
}

export function GuestDashboardPage() {
  const dispatch = useAppDispatch()
  const customer = useAppSelector((state) => state.auth.customer)
  const cartCount = useAppSelector((state) => state.cart.items.reduce((sum, item) => sum + item.quantity, 0))
  const { orders, status, error } = useAppSelector((state) => state.orders)
  const [notes, setNotes] = useState<GuestNotification[]>([])

  useEffect(() => {
    void dispatch(loadCatalog())
    void dispatch(loadOrders({ page: 1, limit: 40 }))
  }, [dispatch])

  const mine = useMemo(
    () => orders.filter((order) => customer && ownerId(order) === customer._id),
    [orders, customer],
  )

  useEffect(() => {
    if (!customer?._id) return
    mine.forEach((order) => pushGuestOrderNote(customer._id, order))
    setNotes(readGuestNotes(customer._id))
  }, [customer?._id, mine])

  if (!customer) return null

  const active = mine.filter((order) => isActiveOrder(order))
  const unread = notes.filter((note) => !note.read).length

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-center gap-4">
        <GuestPhoto customer={customer} className="size-20 overflow-hidden rounded-full border border-line" />
        <div>
          <p className={kicker}>Guest dashboard</p>
          <h2 className={title}>Welcome, {customer.name}</h2>
          <p className={muted}>{customer.email || customer.phone}</p>
        </div>
      </div>
      {error && <p className={alert}>{error}</p>}
      <div className={stats}>
        <article className={panel}>
          <p className={muted}>Active orders</p>
          <strong className="font-serif text-3xl font-medium">{active.length}</strong>
        </article>
        <article className={panel}>
          <p className={muted}>Carts</p>
          <strong className="font-serif text-3xl font-medium">{cartCount}</strong>
        </article>
        <article className={panel}>
          <p className={muted}>Loyalty points</p>
          <strong className="font-serif text-3xl font-medium">{customer.loyaltyPoints ?? 0}</strong>
        </article>
        <article className={panel}>
          <p className={muted}>Notifications</p>
          <strong className="font-serif text-3xl font-medium">{unread}</strong>
        </article>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link className={btn} to="/menu">Browse the menu</Link>
        <Link to="/guest/orders">Your orders</Link>
        <Link to="/guest/profile">Edit profile</Link>
      </div>
      <section className={stack}>
        <h3 className="font-serif text-2xl font-medium">Latest tickets</h3>
        {status === 'loading' && mine.length === 0 ? (
          <PageSpinner label="Checking the pass…" />
        ) : mine.length === 0 ? (
          <p className={empty}>No tickets yet. Add a dish from the menu when you are ready.</p>
        ) : (
          mine.slice(0, 4).map((order) => (
            <article className={`${panel} flex flex-wrap items-center justify-between gap-3`} key={order._id}>
              <div>
                <strong>{order.orderNumber}</strong>
                <p className={muted}>{when(order.createdAt)} · {order.orderType}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className={pill(normalizeStatus(order))}>{normalizeStatus(order)}</span>
                <strong>{money(order.subtotal)}</strong>
                <Link to={`/guest/orders/${order._id}`}>View</Link>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  )
}

export function GuestProfilePage() {
  const dispatch = useAppDispatch()
  const customer = useAppSelector((state) => state.auth.customer)
  const [form, setForm] = useState({
    name: customer?.name ?? '',
    phone: customer?.phone ?? '',
    email: customer?.email ?? '',
    notes: customer?.notes ?? '',
  })
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!customer?._id) return
    let cancelled = false
    setLoading(true)
    void fetchCustomer(customer._id)
      .then((profile) => {
        if (cancelled) return
        dispatch(setCustomer(profile))
        setForm({
          name: profile.name ?? '',
          phone: profile.phone ?? '',
          email: profile.email ?? '',
          notes: profile.notes ?? '',
        })
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(errorMessage(reason))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [customer?._id, dispatch])

  useEffect(() => {
    if (!image) {
      setPreview('')
      return
    }
    const url = URL.createObjectURL(image)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!customer) return
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      const updated = await updateCustomer(customer._id, form, image)
      dispatch(setCustomer(updated))
      setImage(null)
      setSaved(true)
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setSaving(false)
    }
  }

  if (!customer) return null

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>Guest</p>
        <h2 className={title}>Profile</h2>
      </div>
      {loading ? (
        <PageSpinner label="Loading profile…" />
      ) : (
        <form className={`${panel} ${stack} max-w-xl`} onSubmit={onSubmit}>
          <div className="flex flex-wrap items-center gap-4">
            {preview ? (
              <img className="size-24 rounded-full object-cover" src={preview} alt="" />
            ) : (
              <GuestPhoto customer={customer} className="size-24 overflow-hidden rounded-full border border-line" />
            )}
            <Field label="Profile picture">
              <input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] ?? null)} />
            </Field>
          </div>
          <Field label="Name">
            <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </Field>
          <Field label="Phone">
            <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} required />
          </Field>
          <Field label="Email">
            <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
          </Field>
          <Field label="Notes">
            <textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Allergies, seating preference, or a note for the house" />
          </Field>
          {error && <p className={alert}>{error}</p>}
          {saved && <p className={ok}>Profile saved.</p>}
          <button className={`${btn} w-fit`} disabled={saving}>
            <ButtonBusy busy={saving} idle="Save profile" busyLabel="Saving…" />
          </button>
        </form>
      )}
      <BusyOverlay show={saving} label="Saving profile…" />
    </div>
  )
}

export function GuestMessagesPage() {
  const [messages, setMessages] = useState<GuestMessage[]>([])
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const chatRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = chatRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [messages, loading])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const load = () => {
      setLoading(true)
      void fetchGuestMessages()
        .then((list) => {
          if (!cancelled) setMessages(list)
        })
        .catch((reason: unknown) => {
          if (!cancelled) setError(errorMessage(reason))
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }
    load()
    const onMessage = (message: GuestMessage) => {
      if (!message?._id) return
      setMessages((current) => (current.some((item) => item._id === message._id) ? current : [...current, message]))
    }
    socket.on('message:created', onMessage)
    return () => {
      cancelled = true
      socket.off('message:created', onMessage)
    }
  }, [])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const message = await sendGuestMessage(body)
      setMessages((current) => (current.some((item) => item._id === message._id) ? current : [...current, message]))
      setBody('')
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>House</p>
        <h2 className={title}>Message</h2>
        <p className={`${muted} mt-1`}>Send a note to the restaurant. Admin and manager can reply here.</p>
      </div>
      {error && <p className={alert}>{error}</p>}
      <section className={`${chatBox} max-w-3xl`}>
        <div className={chatScroll} ref={chatRef}>
          {loading ? (
            <PageSpinner label="Loading messages…" />
          ) : messages.length === 0 ? (
            <p className={empty}>No messages yet. Write the first note below.</p>
          ) : (
            <div className={stack}>
              {messages.map((message) => {
                const mine = message.from === 'guest'
                return (
                  <article className={chatBubble(mine)} key={message._id}>
                    <p className={chatMeta(mine)}>
                      {mine
                        ? 'You'
                        : `${message.staffName || 'Rue & Ember'}${message.staffRole ? ` · ${message.staffRole}` : ''}`}
                      {' · '}
                      {when(message.createdAt)}
                    </p>
                    <p className="mt-1">{message.body}</p>
                  </article>
                )
              })}
            </div>
          )}
        </div>
        <form className={`${stack} border-t border-line p-4`} onSubmit={onSubmit}>
          <Field label="New message">
            <textarea value={body} onChange={(event) => setBody(event.target.value)} required placeholder="Ask about a ticket, allergy, or delivery." />
          </Field>
          <button className={`${btn} w-fit`} disabled={saving}>
            <ButtonBusy busy={saving} idle="Send message" busyLabel="Sending…" />
          </button>
        </form>
      </section>
      <BusyOverlay show={saving} label="Sending message…" />
    </div>
  )
}

export function GuestNotificationsPage() {
  const dispatch = useAppDispatch()
  const customer = useAppSelector((state) => state.auth.customer)
  const { orders, status } = useAppSelector((state) => state.orders)
  const [notes, setNotes] = useState<GuestNotification[]>([])

  useEffect(() => {
    void dispatch(loadOrders({ page: 1, limit: 40 }))
  }, [dispatch])

  useEffect(() => {
    if (!customer?._id) return
    orders
      .filter((order) => ownerId(order) === customer._id)
      .forEach((order) => pushGuestOrderNote(customer._id, order))
    setNotes(readGuestNotes(customer._id))
  }, [customer?._id, orders])

  function markRead() {
    if (!customer?._id) return
    markGuestNotesRead(customer._id)
    setNotes(readGuestNotes(customer._id))
  }

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>Pass</p>
          <h2 className={title}>Notification</h2>
        </div>
        {notes.some((note) => !note.read) && (
          <button className={btn} type="button" onClick={markRead}>Mark all read</button>
        )}
      </div>
      {status === 'loading' && notes.length === 0 ? (
        <PageSpinner label="Loading notifications…" />
      ) : notes.length === 0 ? (
        <p className={empty}>No notifications yet. Ticket updates will land here.</p>
      ) : (
        notes.map((note) => (
          <article className={`${panel} ${stack}`} key={note.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <strong>{note.title}</strong>
              <span className={pill(note.status)}>{note.status}</span>
            </div>
            <p>{note.body}</p>
            <div className="flex items-center justify-between gap-3">
              <p className={muted}>{when(note.at)}{note.read ? '' : ' · New'}</p>
              <Link to={`/guest/orders/${note.orderId}`}>Open ticket</Link>
            </div>
          </article>
        ))
      )}
    </div>
  )
}
