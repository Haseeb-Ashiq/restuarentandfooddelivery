import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { money, mediaUrl } from '../lib/format'
import { Field } from '../components/Layout'
import { OrderItemPhoto } from '../components/OrderItems'
import { BusyOverlay, ButtonBusy, Spinner } from '../components/Spinner'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { clearCart, removeFromCart, setNote, setQuantity } from '../store/slices/cartSlice'
import { loadCatalog } from '../store/slices/catalogSlice'
import { clearOrderError, submitOrder } from '../store/slices/ordersSlice'
import { guestPaths } from '../lib/guestPaths'
import type { OrderType } from '../types'
import { alert, btn, btnDanger, btnGhost, control, empty, kicker, muted, page, panel, split, stack, title } from '../ui'

export function CartPage() {
  const items = useAppSelector((state) => state.cart.items)
  const customer = useAppSelector((state) => state.auth.customer)
  const dispatch = useAppDispatch()
  const paths = guestPaths(Boolean(customer))
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)

  return (
    <div className={page}>
      <p className={kicker}>Your table</p>
      <h2 className={title}>Cart</h2>
      {items.length === 0 ? (
        <p className={empty}>
          The cart is empty. <Link to="/menu">Browse the menu.</Link>
        </p>
      ) : (
        <div className={`${split} mt-4`}>
          <div className={stack}>
            {items.map((item) => (
              <article className={`${panel} ${stack}`} key={item.menuItem}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="grid size-18 place-items-center overflow-hidden rounded-xl bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-2xl">
                      {item.image ? <img className="h-full w-full object-cover" src={mediaUrl(item.image)} alt="" /> : item.name.slice(0, 1)}
                    </div>
                    <div>
                      <strong>{item.name}</strong>
                      <p className={muted}>{money(item.unitPrice)}</p>
                    </div>
                  </div>
                  <div className="inline-flex items-center rounded-full border border-line">
                    <button className="size-8" onClick={() => dispatch(setQuantity({ menuItem: item.menuItem, quantity: item.quantity - 1 }))}>−</button>
                    <span>{item.quantity}</span>
                    <button className="size-8" onClick={() => dispatch(setQuantity({ menuItem: item.menuItem, quantity: item.quantity + 1 }))}>+</button>
                  </div>
                </div>
                <input
                  className={control}
                  placeholder="Note for the kitchen"
                  value={item.specialInstructions ?? ''}
                  onChange={(event) =>
                    dispatch(setNote({ menuItem: item.menuItem, specialInstructions: event.target.value }))
                  }
                />
                <button className={`${btnDanger} w-fit`} onClick={() => dispatch(removeFromCart(item.menuItem))}>
                  Remove
                </button>
              </article>
            ))}
          </div>
          <aside className={`${panel} ${stack}`}>
            <h3 className="font-serif text-3xl font-medium">{money(total)}</h3>
            <p className={muted}>{items.reduce((sum, item) => sum + item.quantity, 0)} plates</p>
            <Link className={btn} to={paths.checkout}>Checkout</Link>
            <button className={btnGhost} onClick={() => dispatch(clearCart())}>Clear cart</button>
          </aside>
        </div>
      )}
    </div>
  )
}

export function CheckoutPage() {
  const items = useAppSelector((state) => state.cart.items)
  const tables = useAppSelector((state) => state.catalog.tables)
  const catalogStatus = useAppSelector((state) => state.catalog.status)
  const customer = useAppSelector((state) => state.auth.customer)
  const paths = guestPaths(Boolean(customer))
  const { placing, error } = useAppSelector((state) => state.orders)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const [orderType, setOrderType] = useState<OrderType>('delivery')
  const [table, setTable] = useState('')
  const [guestName, setGuestName] = useState(customer?.name ?? '')
  const [guestPhone, setGuestPhone] = useState(customer?.phone ?? '')
  const [line1, setLine1] = useState('')
  const [area, setArea] = useState('')
  const [city, setCity] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    void dispatch(loadCatalog())
  }, [dispatch])
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!customer) return
    dispatch(clearOrderError())
    const result = await dispatch(
      submitOrder({
        orderType,
        customer: customer?._id,
        table: orderType === 'dine-in' ? table || undefined : undefined,
        guestName: guestName.trim() || customer?.name,
        guestPhone: guestPhone.trim() || customer?.phone,
        deliveryAddress:
          orderType === 'delivery'
            ? { line1: line1.trim(), area: area.trim(), city: city.trim(), notes: notes.trim() }
            : undefined,
        items: items.map((item) => ({
          menuItem: item.menuItem,
          name: item.name,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          specialInstructions: item.specialInstructions,
        })),
      }),
    )
    if (submitOrder.fulfilled.match(result)) {
      dispatch(clearCart())
      void dispatch(loadCatalog())
      navigate(paths.order(result.payload._id))
    }
  }

  if (items.length === 0) {
    return (
      <div className={page}>
        <p className={empty}>Add a dish before checkout.</p>
      </div>
    )
  }

  if (!customer) {
    return (
      <div className={page}>
        <p className={kicker}>Online order</p>
        <h2 className={title}>Sign in to place this order</h2>
        <div className={`${panel} ${stack} mt-4 max-w-lg`}>
          <p>Only a registered guest can place an order online. Sign in or create a profile, then return to checkout with your address.</p>
          <Link className={btn} to="/login?next=/guest/checkout">Sign in</Link>
          <Link to="/register?next=/guest/checkout">Create a guest profile</Link>
        </div>
      </div>
    )
  }

  return (
    <div className={page}>
      <p className={kicker}>Send it through</p>
      <h2 className={title}>Checkout</h2>
      <form className={`${split} mt-4`} onSubmit={onSubmit}>
        <div className={`${panel} ${stack}`}>
          <label className="grid gap-1 text-sm">
            <span className={muted}>How should it arrive?</span>
            <select className={control} value={orderType} onChange={(event) => setOrderType(event.target.value as OrderType)}>
              <option value="delivery">Delivery</option>
              <option value="takeaway">Takeaway</option>
              <option value="dine-in">Dine in</option>
            </select>
          </label>
          {orderType === 'dine-in' && (
            <label className="grid gap-1 text-sm">
              <span className={muted}>Table</span>
              <select
                className={control}
                value={table}
                onChange={(event) => setTable(event.target.value)}
                required={tables.some((item) => item.status === 'available')}
              >
                <option value="">Choose a table</option>
                {tables
                  .filter((item) => item.status === 'available')
                  .map((item) => (
                    <option key={item._id} value={item._id}>
                      {item.tableNumber} · seats {item.capacity}
                    </option>
                  ))}
              </select>
              {catalogStatus === 'loading' && tables.length === 0 && (
                <p className={`${muted} flex items-center gap-2`}>
                  <Spinner size="sm" />
                  Loading tables…
                </p>
              )}
              {tables.length > 0 && tables.every((item) => item.status !== 'available') && (
                <p className={muted}>Every table is booked right now. Choose takeaway or delivery.</p>
              )}
            </label>
          )}
          <Field label="Name">
            <input value={guestName} onChange={(event) => setGuestName(event.target.value)} required={orderType === 'delivery'} />
          </Field>
          <Field label="Phone">
            <input value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} required={orderType === 'delivery'} />
          </Field>
          {orderType === 'delivery' && (
            <>
              <Field label="Street address">
                <input value={line1} onChange={(event) => setLine1(event.target.value)} required />
              </Field>
              <Field label="Area">
                <input value={area} onChange={(event) => setArea(event.target.value)} />
              </Field>
              <Field label="City">
                <input value={city} onChange={(event) => setCity(event.target.value)} required />
              </Field>
              <Field label="Delivery notes">
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Gate code, landmark, or drop-off note" />
              </Field>
            </>
          )}
          <p className={muted}>This ticket is under {customer.name}.</p>
          {error && <p className={alert}>{error}</p>}
          <button className={btn} disabled={placing}>
            <ButtonBusy busy={placing} idle={`Place order · ${money(total)}`} busyLabel="Sending…" />
          </button>
        </div>
        <aside className={`${panel} ${stack}`}>
          {items.map((item) => (
            <div className="flex items-center justify-between gap-3" key={item.menuItem}>
              <div className="flex min-w-0 items-center gap-3">
                <OrderItemPhoto name={item.name} image={item.image} className="size-12 rounded-xl" />
                <span>{item.quantity} × {item.name}</span>
              </div>
              <span>{money(item.unitPrice * item.quantity)}</span>
            </div>
          ))}
        </aside>
      </form>
      <BusyOverlay show={placing} label="Sending your order…" />
    </div>
  )
}
