import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { reviewMenuItem } from '../api/restaurant'
import { errorMessage } from '../api/client'
import { Field } from './Layout'
import { ButtonBusy } from './Spinner'
import { OrderItemPhoto } from './OrderItems'
import { hasReviewedDish, markDishReviewed } from '../lib/reviews'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { loadCatalog } from '../store/slices/catalogSlice'
import { useI18n } from '../i18n/LanguageContext'
import type { Order, OrderLine } from '../types'
import { alert, btn, muted, ok, panel, stack } from '../ui'

function menuItemId(value: OrderLine['menuItem'] | { _id?: string }) {
  if (!value) return ''
  return typeof value === 'string' ? value : value._id ?? ''
}

function uniqueDishes(items: OrderLine[]) {
  const seen = new Set<string>()
  return items.filter((item) => {
    const id = menuItemId(item.menuItem)
    if (!id || seen.has(id)) return false
    seen.add(id)
    return true
  })
}

function StarPicker({
  value,
  onChange,
}: {
  value: number
  onChange: (rating: number) => void
}) {
  const { t } = useI18n()
  return (
    <div className="flex gap-1" role="radiogroup" aria-label={t('rating')}>
      {[1, 2, 3, 4, 5].map((rating) => (
        <button
          key={rating}
          type="button"
          className={`text-2xl ${rating <= value ? 'text-ember' : 'text-line'}`}
          aria-label={t('rateStars', { count: rating })}
          aria-checked={value === rating}
          role="radio"
          onClick={() => onChange(rating)}
        >
          ★
        </button>
      ))}
    </div>
  )
}

function DishReviewForm({
  orderId,
  item,
  customerId,
}: {
  orderId: string
  item: OrderLine
  customerId: string
}) {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const menus = useAppSelector((state) => state.catalog.menus)
  const menuId = menuItemId(item.menuItem)
  const photo = menus.find((menu) => menu._id === menuId)?.images?.[0]
  const [rating, setRating] = useState(0)
  const [review, setReview] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(() => hasReviewedDish(orderId, menuId))

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!menuId || rating < 1 || !review.trim()) return
    setSaving(true)
    setError(null)
    try {
      await reviewMenuItem(menuId, { review: review.trim(), rating: String(rating), customerId })
      markDishReviewed(orderId, menuId)
      setDone(true)
      void dispatch(loadCatalog())
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="grid gap-3 rounded-2xl border border-line bg-cream/50 p-3" onSubmit={onSubmit}>
      <div className="flex items-center gap-3">
        <OrderItemPhoto name={item.name} image={photo} />
        <strong>{item.name}</strong>
      </div>
      {done ? (
        <p className={ok}>{t('reviewThanks')}</p>
      ) : (
        <>
          <StarPicker value={rating} onChange={setRating} />
          <Field label={t('yourReview')}>
            <textarea
              value={review}
              onChange={(event) => setReview(event.target.value)}
              placeholder={t('reviewPlaceholder')}
              required
            />
          </Field>
          {error && <p className={alert}>{error}</p>}
          <button className={`${btn} w-fit`} disabled={saving || rating < 1 || !review.trim()}>
            <ButtonBusy busy={saving} idle={t('sendReview')} busyLabel={t('sending')} />
          </button>
        </>
      )}
    </form>
  )
}

export function OrderReview({ order }: { order: Order }) {
  const { t } = useI18n()
  const customer = useAppSelector((state) => state.auth.customer)
  const dishes = useMemo(() => uniqueDishes(order.items), [order.items])

  if (order.status !== 'completed' || dishes.length === 0) return null

  return (
    <article className={`${panel} ${stack}`}>
      <div>
        <h3 className="font-serif text-2xl font-medium">{t('reviewDishes')}</h3>
        <p className={muted}>{t('reviewDishesLead')}</p>
      </div>
      {!customer?.token || !customer._id ? (
        <p className={muted}>
          {t('signInToReview')}{' '}
          <Link to="/login">{t('signIn')}</Link>
        </p>
      ) : (
        dishes.map((item) => (
          <DishReviewForm
            key={menuItemId(item.menuItem)}
            orderId={order._id}
            item={item}
            customerId={customer._id}
          />
        ))
      )}
    </article>
  )
}
