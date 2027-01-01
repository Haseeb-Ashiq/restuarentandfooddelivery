import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { money, mediaUrl } from '../lib/format'
import { cartSalePrice } from '../lib/menuPrice'
import { useNow } from '../lib/useNow'
import { MenuPrice } from '../components/MenuPrice'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Field } from '../components/Layout'
import { PaymentPicker } from '../components/PaymentPicker'
import { HouseHours } from '../components/HouseHours'
import { StripePaymentPanel, type StripePaymentHandle } from '../components/StripePaymentPanel'
import { OrderItemPhoto } from '../components/OrderItems'
import { BusyOverlay, ButtonBusy, Spinner } from '../components/Spinner'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { clearCart, removeFromCart, setNote, setQuantity } from '../store/slices/cartSlice'
import { loadCatalog } from '../store/slices/catalogSlice'
import { clearOrderError, submitOrder } from '../store/slices/ordersSlice'
import { guestPaths } from '../lib/guestPaths'
import { useI18n } from '../i18n/LanguageContext'
import { useSettings } from '../settings/SettingsContext'
import { isHouseOpen } from '../lib/hours'
import type { OrderType, PaymentMethod } from '../types'
import { alert, btn, btnDanger, btnGhost, control, empty, kicker, muted, page, panel, split, stack, title } from '../ui'

export function CartPage() {
  const { t } = useI18n()
  const items = useAppSelector((state) => state.cart.items)
  const menus = useAppSelector((state) => state.catalog.menus)
  const customer = useAppSelector((state) => state.auth.customer)
  const dispatch = useAppDispatch()
  const paths = guestPaths(Boolean(customer))
  const now = useNow()
  const total = items.reduce((sum, item) => sum + cartSalePrice(item.menuItem, item.unitPrice, menus, now) * item.quantity, 0)
  const [pendingRemove, setPendingRemove] = useState<{ menuItem: string; name: string } | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    if (menus.length === 0) void dispatch(loadCatalog())
  }, [dispatch, menus.length])

  return (
    <div className={page}>
      <p className={kicker}>{t('yourTable')}</p>
      <h2 className={title}>{t('cart')}</h2>
      {items.length === 0 ? (
        <p className={empty}>
          {t('cartEmpty')} <Link to="/menu">{t('browseTheMenu')}</Link>
        </p>
      ) : (
        <div className={`${split} mt-4`}>
          <div className={stack}>
            {items.map((item) => {
              const menu = menus.find((entry) => entry._id === item.menuItem)
              return (
              <article className={`${panel} ${stack}`} key={item.menuItem}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="grid size-18 place-items-center overflow-hidden rounded-xl bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-2xl">
                      {item.image ? <img className="h-full w-full object-cover" src={mediaUrl(item.image)} alt="" /> : item.name.slice(0, 1)}
                    </div>
                    <div className="grid gap-0.5">
                      <strong>{item.name}</strong>
                      {menu ? (
                        <MenuPrice item={menu} className="items-start text-sm" size="sm" liveOnly />
                      ) : (
                        <p className={muted}>{money(cartSalePrice(item.menuItem, item.unitPrice, menus, now))}</p>
                      )}
                    </div>
                  </div>
                  <div className="inline-flex items-center rounded-full border border-line">
                    <button
                      className="size-8"
                      onClick={() => {
                        if (item.quantity <= 1) {
                          setPendingRemove({ menuItem: item.menuItem, name: item.name })
                          return
                        }
                        dispatch(setQuantity({ menuItem: item.menuItem, quantity: item.quantity - 1 }))
                      }}
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button className="size-8" onClick={() => dispatch(setQuantity({ menuItem: item.menuItem, quantity: item.quantity + 1 }))}>+</button>
                  </div>
                </div>
                <input
                  className={control}
                  placeholder={t('kitchenNote')}
                  value={item.specialInstructions ?? ''}
                  onChange={(event) =>
                    dispatch(setNote({ menuItem: item.menuItem, specialInstructions: event.target.value }))
                  }
                />
                <button className={`${btnDanger} w-fit`} onClick={() => setPendingRemove({ menuItem: item.menuItem, name: item.name })}>
                  {t('remove')}
                </button>
              </article>
              )
            })}
          </div>
          <aside className={`${panel} ${stack}`}>
            <h3 className="font-serif text-3xl font-medium">{money(total)}</h3>
            <p className={muted}>{t('plates', { count: items.reduce((sum, item) => sum + item.quantity, 0) })}</p>
            <Link className={btn} to={paths.checkout}>{t('checkout')}</Link>
            <button className={btnGhost} onClick={() => setConfirmClear(true)}>{t('clearCart')}</button>
          </aside>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title={t('confirmDelete')}
        message={t('confirmRemoveNamed', { name: pendingRemove?.name ?? '' })}
        confirmLabel={t('remove')}
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => {
          if (!pendingRemove) return
          dispatch(removeFromCart(pendingRemove.menuItem))
          setPendingRemove(null)
        }}
      />
      <ConfirmDialog
        open={confirmClear}
        title={t('confirmDelete')}
        message={t('confirmClearCart')}
        confirmLabel={t('clearCart')}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          dispatch(clearCart())
          setConfirmClear(false)
        }}
      />
    </div>
  )
}

export function CheckoutPage() {
  const { t } = useI18n()
  const items = useAppSelector((state) => state.cart.items)
  const menus = useAppSelector((state) => state.catalog.menus)
  const tables = useAppSelector((state) => state.catalog.tables)
  const catalogStatus = useAppSelector((state) => state.catalog.status)
  const customer = useAppSelector((state) => state.auth.customer)
  const paths = guestPaths(Boolean(customer))
  const { placing, error } = useAppSelector((state) => state.orders)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const now = useNow()
  const { settings } = useSettings()
  const [orderType, setOrderType] = useState<OrderType>('delivery')
  const deliveryClosed = orderType === 'delivery' && !isHouseOpen(settings.hours, new Date(now))
  const [table, setTable] = useState('')
  const [guestName, setGuestName] = useState(customer?.name ?? '')
  const [guestPhone, setGuestPhone] = useState(customer?.phone ?? '')
  const [line1, setLine1] = useState('')
  const [area, setArea] = useState('')
  const [city, setCity] = useState('')
  const [notes, setNotes] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('')
  const [paying, setPaying] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)
  const stripeRef = useRef<StripePaymentHandle>(null)

  useEffect(() => {
    void dispatch(loadCatalog())
  }, [dispatch])
  const total = items.reduce((sum, item) => sum + cartSalePrice(item.menuItem, item.unitPrice, menus, now) * item.quantity, 0)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!customer) return
    if (deliveryClosed) return
    if (!paymentMethod) return
    dispatch(clearOrderError())
    setPayError(null)
    let paymentIntentId: string | undefined
    if (paymentMethod === 'stripe') {
      setPaying(true)
      try {
        paymentIntentId = await stripeRef.current?.confirm()
        if (!paymentIntentId) throw new Error(t('completeCardPayment'))
      } catch (caught) {
        setPayError(caught instanceof Error ? caught.message : t('paymentFailed'))
        setPaying(false)
        return
      }
      setPaying(false)
    }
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
        paymentMethod: paymentMethod || undefined,
        paymentIntentId,
        items: items.map((item) => ({
          menuItem: item.menuItem,
          name: item.name,
          unitPrice: cartSalePrice(item.menuItem, item.unitPrice, menus, now),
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
        <p className={empty}>{t('addDishBeforeCheckout')}</p>
      </div>
    )
  }

  if (!customer) {
    return (
      <div className={page}>
        <p className={kicker}>{t('onlineOrder')}</p>
        <h2 className={title}>{t('signInToOrder')}</h2>
        <div className={`${panel} ${stack} mt-4 max-w-lg`}>
          <p>{t('registeredGuestOnly')}</p>
          <Link className={btn} to="/login?next=/guest/checkout">{t('signIn')}</Link>
          <Link to="/register?next=/guest/checkout">{t('createGuestProfile')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className={page}>
      <p className={kicker}>{t('sendItThrough')}</p>
      <h2 className={title}>{t('checkout')}</h2>
      <form className={`${split} mt-4`} onSubmit={onSubmit}>
        <div className={`${panel} ${stack}`}>
          <label className="grid gap-1 text-sm">
            <span className={muted}>{t('howShouldItArrive')}</span>
            <select
              className={control}
              value={orderType}
              onChange={(event) => {
                setOrderType(event.target.value as OrderType)
                setPaymentMethod('')
              }}
            >
              <option value="delivery">{t('delivery')}</option>
              <option value="takeaway">{t('takeaway')}</option>
              <option value="dine-in">{t('dineIn')}</option>
            </select>
          </label>
          {orderType === 'dine-in' && (
            <label className="grid gap-1 text-sm">
              <span className={muted}>{t('table')}</span>
              <select
                className={control}
                value={table}
                onChange={(event) => setTable(event.target.value)}
                required={tables.some((item) => item.status === 'available')}
              >
                <option value="">{t('chooseTable')}</option>
                {tables
                  .filter((item) => item.status === 'available')
                  .map((item) => (
                    <option key={item._id} value={item._id}>
                      {t('seatsCount', { table: item.tableNumber, count: item.capacity })}
                    </option>
                  ))}
              </select>
              {catalogStatus === 'loading' && tables.length === 0 && (
                <p className={`${muted} flex items-center gap-2`}>
                  <Spinner size="sm" />
                  {t('loadingTables')}
                </p>
              )}
              {tables.length > 0 && tables.every((item) => item.status !== 'available') && (
                <p className={muted}>{t('everyTableBooked')}</p>
              )}
            </label>
          )}
          <Field label={t('name')}>
            <input value={guestName} onChange={(event) => setGuestName(event.target.value)} required={orderType === 'delivery'} />
          </Field>
          <Field label={t('phone')}>
            <input value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} required={orderType === 'delivery'} />
          </Field>
          {orderType === 'delivery' && (
            <>
              <Field label={t('streetAddress')}>
                <input value={line1} onChange={(event) => setLine1(event.target.value)} required />
              </Field>
              <Field label={t('area')}>
                <input value={area} onChange={(event) => setArea(event.target.value)} />
              </Field>
              <Field label={t('city')}>
                <input value={city} onChange={(event) => setCity(event.target.value)} required />
              </Field>
              <Field label={t('deliveryNotes')}>
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={t('deliveryPlaceholder')} />
              </Field>
            </>
          )}
          <PaymentPicker value={paymentMethod} onChange={setPaymentMethod} orderType={orderType} />
          {paymentMethod === 'stripe' && (
            <StripePaymentPanel
              ref={stripeRef}
              orderType={orderType}
              items={items.map((item) => ({ menuItem: item.menuItem, quantity: item.quantity }))}
            />
          )}
          <p className={muted}>{t('ticketUnder', { name: customer.name })}</p>
          {deliveryClosed && <p className={alert}>{t('deliveryClosed')}</p>}
          {(error || payError) && <p className={alert}>{payError || error}</p>}
          <button className={btn} disabled={deliveryClosed || placing || paying || !paymentMethod}>
            <ButtonBusy busy={placing || paying} idle={t('placeOrder', { total: money(total) })} busyLabel={t('sending')} />
          </button>
        </div>
        <aside className={`${panel} ${stack}`}>
          <HouseHours compact />
          {items.map((item) => (
            <div className="flex items-center justify-between gap-3" key={item.menuItem}>
              <div className="flex min-w-0 items-center gap-3">
                <OrderItemPhoto name={item.name} image={item.image} className="size-12 rounded-xl" />
                <span>{item.quantity} × {item.name}</span>
              </div>
              <span>{money(cartSalePrice(item.menuItem, item.unitPrice, menus, now) * item.quantity)}</span>
            </div>
          ))}
        </aside>
      </form>
      <BusyOverlay show={placing || paying} label={t('sendingOrder')} />
    </div>
  )
}
