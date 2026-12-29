import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { OrderItemPhoto } from '../components/OrderItems'
import { PaymentPicker } from '../components/PaymentPicker'
import { BusyOverlay, ButtonBusy, PageSpinner, Spinner } from '../components/Spinner'
import { MenuPrice } from '../components/MenuPrice'
import { categoryId, mediaUrl, money } from '../lib/format'
import { salePrice } from '../lib/menuPrice'
import { useNow } from '../lib/useNow'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { loadCatalog } from '../store/slices/catalogSlice'
import { clearOrderError, submitOrder } from '../store/slices/ordersSlice'
import { loadCustomers } from '../store/slices/peopleSlice'
import { useI18n } from '../i18n/LanguageContext'
import type { MenuItem, OrderType, PaymentMethod } from '../types'
import { alert, btn, chip, control, empty, kicker, muted, panel, stack, title } from '../ui'

interface DraftLine {
  menuItem: string
  name: string
  unitPrice: number
  quantity: number
}

export function StaffTicketPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { menus, categories, tables, status: catalogStatus } = useAppSelector((state) => state.catalog)
  const customers = useAppSelector((state) => state.people.customers)
  const { placing, error } = useAppSelector((state) => state.orders)
  const [lines, setLines] = useState<DraftLine[]>([])
  const [orderType, setOrderType] = useState<OrderType>('dine-in')
  const [table, setTable] = useState('')
  const [customer, setCustomer] = useState('')
  const [line1, setLine1] = useState('')
  const [area, setArea] = useState('')
  const [city, setCity] = useState('')
  const [notes, setNotes] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('')
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [pendingRemove, setPendingRemove] = useState<DraftLine | null>(null)
  const now = useNow()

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

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (lines.length === 0) return
    if (orderType === 'delivery' && !customer) return
    if (orderType === 'delivery' && !paymentMethod) return
    const guest = customers.find((item) => item._id === customer)
    dispatch(clearOrderError())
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
        items: lines,
      }),
    )
    if (submitOrder.fulfilled.match(result)) {
      void dispatch(loadCatalog())
      navigate('/staff/orders')
    }
  }

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>{t('service')}</p>
        <h2 className={title}>{t('newTicket')}</h2>
      </div>
      <form className="grid items-start gap-4 xl:grid-cols-[1.5fr_0.8fr]" onSubmit={onSubmit}>
        <div className={stack}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" className={chip(filter === 'all')} onClick={() => setFilter('all')}>
                {t('all')}
              </button>
              {categories.map((category) => (
                <button
                  key={category._id}
                  type="button"
                  className={chip(filter === category._id)}
                  onClick={() => setFilter(category._id)}
                >
                  {category.name}
                </button>
              ))}
            </div>
            <input
              className={`${control} max-w-56`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('searchDishes')}
            />
          </div>
          {catalogStatus === 'loading' && menus.length === 0 ? (
            <PageSpinner label={t('loadingDishes')} />
          ) : visible.length === 0 ? (
            <p className={empty}>{t('noDishesMatch')}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {visible.map((item) => {
                const photo = mediaUrl(item.images?.[0])
                const count = quantityOf(item._id)
                const soldOut = item.isAvailable === false
                return (
                  <article
                    key={item._id}
                    className="flex w-full max-w-44 flex-col overflow-hidden rounded-xl border border-line bg-paper"
                  >
                    <div className="grid h-30 overflow-hidden place-items-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-xl text-ink-soft">
                      {photo ? <img className="h-30 w-full max-h-30 object-cover" src={photo} alt="" /> : item.name.slice(0, 1)}
                    </div>
                    <div className="flex flex-1 flex-col gap-1 p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <strong className="text-sm leading-tight">{item.name}</strong>
                        <MenuPrice item={item} className="font-serif text-sm" size="sm" />
                      </div>
                      <p className={`${muted} text-xs`}>{names.get(categoryId(item.category)) || t('kitchen')}</p>
                      {count > 0 ? (
                        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                          <div className="inline-flex items-center rounded-full border border-line">
                            <button
                              type="button"
                              className="size-7 text-sm"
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
                            <span className="text-sm">{count}</span>
                            <button type="button" className="size-7 text-sm" onClick={() => addDish(item)}>
                              +
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={`${btn} mt-auto px-2 py-1 text-xs`}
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
        <aside className={`${panel} ${stack} xl:sticky xl:top-20`}>
          <h3 className="font-serif text-2xl">{t('ticket')}</h3>
          {lines.length === 0 ? (
            <p className={muted}>{t('chooseDishCard')}</p>
          ) : (
            lines.map((line) => (
              <div className="flex items-center justify-between gap-3" key={line.menuItem}>
                <div className="flex min-w-0 items-center gap-3">
                  <OrderItemPhoto
                    name={line.name}
                    image={menus.find((item) => item._id === line.menuItem)?.images?.[0]}
                    className="size-12 rounded-xl"
                  />
                  <span>{line.quantity} × {line.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span>{money(currentPrice(line) * line.quantity)}</span>
                  <button
                    type="button"
                    className="text-sm text-danger"
                    onClick={() => setPendingRemove(line)}
                  >
                    {t('remove')}
                  </button>
                </div>
              </div>
            ))
          )}
          <label className="grid gap-1 text-sm">
            <span className={muted}>{t('orderType')}</span>
            <select className={control} value={orderType} onChange={(event) => setOrderType(event.target.value as OrderType)}>
              <option value="dine-in">{t('dineIn')}</option>
              <option value="takeaway">{t('takeaway')}</option>
              <option value="delivery">{t('delivery')}</option>
            </select>
          </label>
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
          <label className="grid gap-1 text-sm">
            <span className={muted}>{t('guest')}</span>
            <select
              className={control}
              value={customer}
              required={orderType === 'delivery'}
              onChange={(event) => setCustomer(event.target.value)}
            >
              <option value="">{orderType === 'delivery' ? t('chooseRegisteredGuest') : t('walkIn')}</option>
              {customers.map((item) => (
                <option key={item._id} value={item._id}>{item.name}</option>
              ))}
            </select>
          </label>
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
              <PaymentPicker value={paymentMethod} onChange={setPaymentMethod} />
            </>
          )}
          <strong className="font-serif text-3xl font-medium">{money(total)}</strong>
          {error && <p className={alert}>{error}</p>}
          <button className={btn} disabled={placing || lines.length === 0 || (orderType === 'delivery' && !paymentMethod)}>
            <ButtonBusy busy={placing} idle={t('sendToKitchen')} busyLabel={t('sending')} />
          </button>
        </aside>
      </form>
      <BusyOverlay show={placing} label={t('sendingToKitchen')} />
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
    </div>
  )
}
