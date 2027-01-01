import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { GuestPicker } from '../components/GuestPicker'
import { OrderItemPhoto } from '../components/OrderItems'
import { PaymentPicker } from '../components/PaymentPicker'
import { StripePaymentPanel, type StripePaymentHandle } from '../components/StripePaymentPanel'
import { BusyOverlay, ButtonBusy, PageSpinner, Spinner } from '../components/Spinner'
import { MenuPrice } from '../components/MenuPrice'
import { categoryId, mediaUrl, money } from '../lib/format'
import { salePrice } from '../lib/menuPrice'
import { useNow } from '../lib/useNow'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { loadCatalog } from '../store/slices/catalogSlice'
import { clearOrderError, submitOrder } from '../store/slices/ordersSlice'
import { loadCustomers } from '../store/slices/peopleSlice'
import { staffCan } from '../lib/privileges'
import { useI18n } from '../i18n/LanguageContext'
import { useSettings } from '../settings/SettingsContext'
import { isHouseOpen } from '../lib/hours'
import type { MenuItem, OrderType, PaymentMethod } from '../types'
import { alert, btn, control, empty, kicker, muted, title } from '../ui'

interface DraftLine {
  menuItem: string
  name: string
  unitPrice: number
  quantity: number
}

const ORDER_TYPES: OrderType[] = ['dine-in', 'takeaway', 'delivery']

function CategoryChip({
  label,
  image,
  active,
  onClick,
}: {
  label: string
  image?: string
  active: boolean
  onClick: () => void
}) {
  const photo = mediaUrl(image)
  const [failed, setFailed] = useState(false)

  return (
    <button
      type="button"
      aria-pressed={active}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border py-0.5 pe-2.5 ps-0.5 text-xs font-medium ${
        active ? 'border-ink bg-ink text-cream' : 'border-line bg-cream text-ink hover:border-ember/50'
      }`}
      onClick={onClick}
    >
      <span
        aria-hidden="true"
        className={`grid size-7 overflow-hidden rounded-full ${
          active ? 'bg-white/15' : 'bg-linear-to-br from-[#efe2d0] to-[#d7c3a6]'
        }`}
      >
        {photo && !failed ? (
          <img className="h-full w-full object-cover" src={photo} alt="" onError={() => setFailed(true)} />
        ) : (
          <span className="grid h-full place-items-center font-serif text-[0.7rem]">{label.slice(0, 1)}</span>
        )}
      </span>
      {label}
    </button>
  )
}

export function StaffTicketPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { menus, categories, tables, status: catalogStatus } = useAppSelector((state) => state.catalog)
  const customers = useAppSelector((state) => state.people.customers)
  const { placing, error } = useAppSelector((state) => state.orders)
  const staff = useAppSelector((state) => state.auth.staff)
  const canCreate = staffCan(staff, 'ticket', 'create')
  const [lines, setLines] = useState<DraftLine[]>([])
  const [orderType, setOrderType] = useState<OrderType>('dine-in')
  const [table, setTable] = useState('')
  const [customer, setCustomer] = useState('')
  const [line1, setLine1] = useState('')
  const [area, setArea] = useState('')
  const [city, setCity] = useState('')
  const [notes, setNotes] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('')
  const [paying, setPaying] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)
  const stripeRef = useRef<StripePaymentHandle>(null)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [pendingRemove, setPendingRemove] = useState<DraftLine | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const now = useNow()
  const { settings } = useSettings()
  const deliveryClosed = orderType === 'delivery' && !isHouseOpen(settings.hours, new Date(now))

  useEffect(() => {
    void dispatch(loadCatalog())
    void dispatch(loadCustomers())
  }, [dispatch])

  const names = useMemo(
    () => new Map(categories.map((category) => [category._id, category.name])),
    [categories],
  )

  const visible = menus.filter((item) => {
    const matchesCategory = filter === 'all' || categoryId(item.category) === filter
    const haystack = `${item.name} ${item.description ?? ''}`.toLowerCase()
    return matchesCategory && haystack.includes(query.trim().toLowerCase())
  })

  function currentPrice(line: DraftLine) {
    const menu = menus.find((item) => item._id === line.menuItem)
    return menu ? salePrice(menu, now) : line.unitPrice
  }

  const total = useMemo(
    () => lines.reduce((sum, line) => sum + currentPrice(line) * line.quantity, 0),
    [lines, menus, now],
  )
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0)

  function quantityOf(id: string) {
    return lines.find((line) => line.menuItem === id)?.quantity ?? 0
  }

  function addDish(dish: MenuItem) {
    if (dish.isAvailable === false) return
    setLines((current) => {
      const existing = current.find((line) => line.menuItem === dish._id)
      if (existing) {
        return current.map((line) =>
          line.menuItem === dish._id ? { ...line, quantity: line.quantity + 1 } : line,
        )
      }
      return [
        ...current,
        { menuItem: dish._id, name: dish.name, unitPrice: salePrice(dish, now), quantity: 1 },
      ]
    })
  }

  function changeQuantity(id: string, quantity: number) {
    setLines((current) => {
      if (quantity < 1) return current.filter((line) => line.menuItem !== id)
      return current.map((line) => (line.menuItem === id ? { ...line, quantity } : line))
    })
  }

  function orderTypeLabel(type: OrderType) {
    if (type === 'dine-in') return t('dineIn')
    if (type === 'takeaway') return t('takeaway')
    return t('delivery')
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (lines.length === 0) return
    if (deliveryClosed) return
    if (orderType === 'delivery' && !customer) return
    if (orderType === 'delivery' && !paymentMethod) return
    const guest = customers.find((item) => item._id === customer)
    dispatch(clearOrderError())
    setPayError(null)
    let paymentIntentId: string | undefined
    if (orderType === 'delivery' && paymentMethod === 'stripe') {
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
        customer: customer || undefined,
        table: orderType === 'dine-in' ? table || undefined : undefined,
        guestName: guest?.name,
        guestPhone: guest?.phone,
        deliveryAddress:
          orderType === 'delivery'
            ? { line1: line1.trim(), area: area.trim(), city: city.trim(), notes: notes.trim() }
            : undefined,
        paymentMethod: orderType === 'delivery' ? paymentMethod || undefined : undefined,
        paymentIntentId,
        items: lines,
      }),
    )
    if (submitOrder.fulfilled.match(result)) {
      void dispatch(loadCatalog())
      navigate(`/staff/orders/${result.payload._id}`)
    }
  }

  return (
    <div className={`grid gap-4 ${lines.length > 0 ? 'pb-24 lg:pb-0' : ''}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>{t('service')}</p>
          <h2 className={title}>{t('newTicket')}</h2>
        </div>
        <p className={`${muted} text-sm`}>
          {itemCount} {t('items')} · {money(total)}
        </p>
      </div>
      <form className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(18.5rem,0.95fr)]" onSubmit={onSubmit}>
        <div className="grid gap-3">
          <div className="rounded-2xl border border-line bg-paper p-3 shadow-[0_18px_50px_rgba(28,20,16,0.05)]">
            <input
              className={control}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('searchDishes')}
            />
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <CategoryChip label={t('all')} active={filter === 'all'} onClick={() => setFilter('all')} />
              {categories.map((category) => (
                <CategoryChip
                  key={category._id}
                  label={category.name}
                  image={category.image?.url}
                  active={filter === category._id}
                  onClick={() => setFilter(category._id)}
                />
              ))}
            </div>
          </div>
          {catalogStatus === 'loading' && menus.length === 0 ? (
            <PageSpinner label={t('loadingDishes')} />
          ) : visible.length === 0 ? (
            <p className={empty}>{t('noDishesMatch')}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
              {visible.map((item) => {
                const photo = mediaUrl(item.images?.[0])
                const count = quantityOf(item._id)
                const soldOut = item.isAvailable === false
                return (
                  <article
                    key={item._id}
                    className={`group flex flex-col overflow-hidden rounded-2xl border bg-paper shadow-[0_14px_36px_rgba(28,20,16,0.06)] transition duration-200 ${
                      count > 0 ? 'border-ember ring-2 ring-ember/20' : 'border-line hover:-translate-y-0.5 hover:shadow-[0_20px_44px_rgba(28,20,16,0.12)]'
                    } ${soldOut ? 'opacity-70' : ''}`}
                  >
                    <button
                      type="button"
                      className="relative aspect-4/3 overflow-hidden bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] text-start disabled:cursor-not-allowed"
                      disabled={soldOut}
                      onClick={() => addDish(item)}
                    >
                      {photo ? (
                        <img className="absolute inset-0 h-full w-full object-cover object-center transition duration-300 group-hover:scale-105" src={photo} alt="" />
                      ) : (
                        <span className="grid h-full place-items-center font-serif text-3xl text-ink-soft">{item.name.slice(0, 1)}</span>
                      )}
                      {count > 0 && (
                        <span className="absolute top-2 end-2 grid min-w-7 place-items-center rounded-full bg-ember px-2 py-0.5 text-xs font-medium text-white shadow">
                          {count}
                        </span>
                      )}
                      {soldOut && (
                        <span className="absolute inset-x-2 bottom-2 rounded-full bg-ink/80 px-2 py-1 text-center text-xs text-cream">
                          {t('soldOut')}
                        </span>
                      )}
                    </button>
                    <div className="flex flex-1 flex-col gap-2 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <strong className="leading-tight">{item.name}</strong>
                        <MenuPrice item={item} className="shrink-0 font-serif text-sm" size="sm" />
                      </div>
                      <p className={`${muted} text-xs`}>{names.get(categoryId(item.category)) || t('kitchen')}</p>
                      {count > 0 ? (
                        <div className="mt-auto flex items-center justify-between gap-2">
                          <span className="hidden text-xs font-medium text-ember-deep sm:inline">{t('onTicket')}</span>
                          <div className="ms-auto inline-flex items-center rounded-full border border-line bg-cream">
                            <button
                              type="button"
                              className="size-8 text-sm"
                              onClick={() => {
                                if (count <= 1) {
                                  const line = lines.find((entry) => entry.menuItem === item._id)
                                  if (line) setPendingRemove(line)
                                  return
                                }
                                changeQuantity(item._id, count - 1)
                              }}
                            >
                              −
                            </button>
                            <span className="min-w-5 text-center text-sm">{count}</span>
                            <button type="button" className="size-8 text-sm" onClick={() => addDish(item)}>
                              +
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={`${btn} mt-auto w-full px-3 py-2 text-sm`}
                          disabled={soldOut}
                          onClick={() => addDish(item)}
                        >
                          {soldOut ? t('soldOut') : t('add')}
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
        <aside id="pos-ticket" className="flex flex-col rounded-2xl border border-line bg-paper shadow-[0_18px_50px_rgba(28,20,16,0.08)] lg:sticky lg:top-4 lg:max-h-[calc(100dvh-11.5rem)] lg:overflow-hidden">
          <div className="flex shrink-0 items-center justify-between gap-3 rounded-t-2xl bg-ink px-4 py-3 text-cream">
            <div>
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-gold">{t('ticket')}</p>
              <h3 className="font-serif text-2xl leading-tight">{t('newTicket')}</h3>
            </div>
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-sm">
              {itemCount} {t('items')}
            </span>
          </div>
          <div className="grid min-h-0 flex-1 gap-2 overflow-y-auto px-3 py-2">
            {lines.length === 0 ? (
              <p className={`${muted} rounded-xl bg-cream px-3 py-6 text-center`}>{t('chooseDishCard')}</p>
            ) : (
              <div className={`grid gap-2 overflow-x-hidden overflow-y-auto overscroll-contain ${lines.length >= 4 ? 'h-[calc(4*4.5rem+3*0.5rem)] shrink-0' : ''}`}>
                {lines.map((line) => (
                  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-cream/60 p-2" key={line.menuItem}>
                    <OrderItemPhoto
                      name={line.name}
                      image={menus.find((item) => item._id === line.menuItem)?.images?.[0]}
                      className="size-11 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{line.name}</p>
                      <p className={`${muted} text-xs`}>{money(currentPrice(line))}</p>
                    </div>
                    <div className="grid shrink-0 justify-items-end gap-1">
                      <span className="text-sm font-medium">{money(currentPrice(line) * line.quantity)}</span>
                      <div className="inline-flex items-center rounded-full border border-line bg-paper">
                        <button
                          type="button"
                          className="size-7 text-sm"
                          onClick={() => {
                            if (line.quantity <= 1) {
                              setPendingRemove(line)
                              return
                            }
                            changeQuantity(line.menuItem, line.quantity - 1)
                          }}
                        >
                          −
                        </button>
                        <span className="min-w-4 text-center text-sm">{line.quantity}</span>
                        <button
                          type="button"
                          className="size-7 text-sm"
                          onClick={() => changeQuantity(line.menuItem, line.quantity + 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {lines.length > 0 && (
              <button type="button" className="justify-self-start text-sm text-danger" onClick={() => setConfirmClear(true)}>
                {t('clearTicket')}
              </button>
            )}
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-cream p-1">
              {ORDER_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`rounded-lg px-2 py-2 text-sm ${
                    orderType === type ? 'bg-ink text-cream' : 'text-ink hover:bg-paper'
                  }`}
                  onClick={() => setOrderType(type)}
                >
                  {orderTypeLabel(type)}
                </button>
              ))}
            </div>
            {orderType === 'dine-in' && (
              <label className="grid gap-1 text-sm">
                <span className={muted}>{t('table')}</span>
                <select className={control} value={table} onChange={(event) => setTable(event.target.value)}>
                  <option value="">{t('noTable')}</option>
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
                  <p className={muted}>{t('everyTableBookedShort')}</p>
                )}
              </label>
            )}
            <div className="grid gap-1 text-sm">
              <span className={muted}>{t('guest')}</span>
              <GuestPicker
                customers={customers}
                value={customer}
                required={orderType === 'delivery'}
                emptyLabel={orderType === 'delivery' ? t('chooseRegisteredGuest') : t('walkIn')}
                onChange={setCustomer}
              />
            </div>
            {orderType === 'delivery' && (
              <>
                <label className="grid gap-1 text-sm">
                  <span className={muted}>{t('streetAddress')}</span>
                  <input className={control} value={line1} onChange={(event) => setLine1(event.target.value)} required />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className={muted}>{t('area')}</span>
                  <input className={control} value={area} onChange={(event) => setArea(event.target.value)} />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className={muted}>{t('city')}</span>
                  <input className={control} value={city} onChange={(event) => setCity(event.target.value)} required />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className={muted}>{t('deliveryNotes')}</span>
                  <input className={control} value={notes} onChange={(event) => setNotes(event.target.value)} />
                </label>
                <PaymentPicker value={paymentMethod} onChange={setPaymentMethod} orderType="delivery" />
                {paymentMethod === 'stripe' && (
                  <StripePaymentPanel
                    ref={stripeRef}
                    orderType="delivery"
                    items={lines.map((item) => ({ menuItem: item.menuItem, quantity: item.quantity }))}
                  />
                )}
              </>
            )}
          </div>
          <div className="grid shrink-0 gap-2 border-t border-line p-3">
            <div className="flex items-end justify-between gap-3">
              <span className={muted}>{t('total')}</span>
              <strong className="font-serif text-3xl font-medium">{money(total)}</strong>
            </div>
            {deliveryClosed && <p className={alert}>{t('deliveryClosed')}</p>}
            {(error || payError) && <p className={alert}>{payError || error}</p>}
            <button className={`${btn} w-full py-3`} disabled={deliveryClosed || !canCreate || placing || paying || lines.length === 0 || (orderType === 'delivery' && (!paymentMethod || !customer))}>
              <ButtonBusy busy={placing || paying} idle={t('sendToKitchen')} busyLabel={t('sending')} />
            </button>
          </div>
        </aside>
      </form>
      {lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 border-t border-line bg-paper/95 px-4 py-3 shadow-[0_-12px_30px_rgba(28,20,16,0.08)] backdrop-blur lg:hidden">
          <div>
            <p className={`${muted} text-xs`}>
              {itemCount} {t('items')}
            </p>
            <strong className="font-serif text-xl font-medium">{money(total)}</strong>
          </div>
          <button
            type="button"
            className={`${btn} px-4 py-2.5 text-sm`}
            onClick={() => document.getElementById('pos-ticket')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            {t('viewTicket')}
          </button>
        </div>
      )}
      <BusyOverlay show={placing || paying} label={t('sendingToKitchen')} />
      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title={t('confirmDelete')}
        message={t('confirmRemoveNamed', { name: pendingRemove?.name ?? '' })}
        confirmLabel={t('remove')}
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => {
          if (!pendingRemove) return
          changeQuantity(pendingRemove.menuItem, 0)
          setPendingRemove(null)
        }}
      />
      <ConfirmDialog
        open={confirmClear}
        title={t('clearTicket')}
        message={t('confirmClearTicket')}
        confirmLabel={t('clearTicket')}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setLines([])
          setConfirmClear(false)
        }}
      />
    </div>
  )
}
