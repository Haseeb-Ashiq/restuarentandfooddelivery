import type { MenuItem } from '../types'

type DiscountFields = Pick<MenuItem, 'discount' | 'discountStartsAt' | 'discountEndsAt'>
type PriceFields = Pick<MenuItem, 'price' | 'discount' | 'discountStartsAt' | 'discountEndsAt'>

export function discountStartsAtMs(item: Pick<MenuItem, 'discountStartsAt'> | null | undefined) {
  if (!item?.discountStartsAt) return 0
  const value = new Date(item.discountStartsAt).getTime()
  return Number.isFinite(value) ? value : 0
}

export function endOfStartDay(value: Date | string | null | undefined) {
  const date = value instanceof Date ? value : value ? new Date(value) : null
  if (!date || !Number.isFinite(date.getTime())) return ''
  return toLocalInput(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59))
}

export function discountEndsAtMs(item: Pick<MenuItem, 'discountStartsAt' | 'discountEndsAt'> | null | undefined) {
  if (item?.discountEndsAt) {
    const value = new Date(item.discountEndsAt).getTime()
    if (Number.isFinite(value) && value > 0) return value
  }
  if (!item?.discountStartsAt) return 0
  const start = new Date(item.discountStartsAt)
  if (!Number.isFinite(start.getTime())) return 0
  return new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59, 999).getTime()
}

export function listedDiscount(item: DiscountFields | null | undefined, now = Date.now()) {
  const discount = Number(item?.discount) || 0
  if (discount <= 0) return 0
  const endsAt = discountEndsAtMs(item)
  if (endsAt && endsAt <= now) return 0
  return Math.min(discount, 100)
}

export function discountOf(item: DiscountFields | null | undefined, now = Date.now()) {
  const discount = listedDiscount(item, now)
  if (discount <= 0) return 0
  const startsAt = discountStartsAtMs(item)
  if (startsAt && startsAt > now) return 0
  return discount
}

export function salePrice(item: PriceFields | null | undefined, now = Date.now()) {
  const original = Number(item?.price) || 0
  const discount = discountOf(item, now)
  if (discount <= 0) return Math.round(original * 100) / 100
  return Math.round(original * (1 - discount / 100) * 100) / 100
}

export function listedSalePrice(item: PriceFields | null | undefined, now = Date.now()) {
  const original = Number(item?.price) || 0
  const discount = listedDiscount(item, now)
  if (discount <= 0) return Math.round(original * 100) / 100
  return Math.round(original * (1 - discount / 100) * 100) / 100
}

export function hasDiscount(item: DiscountFields | null | undefined, now = Date.now()) {
  return discountOf(item, now) > 0
}

export function remainingDiscountMs(item: DiscountFields | null | undefined, now = Date.now()) {
  if (!hasDiscount(item, now)) return 0
  const endsAt = discountEndsAtMs(item)
  if (!endsAt) return 0
  return Math.max(0, endsAt - now)
}

export function upcomingDiscountMs(item: DiscountFields | null | undefined, now = Date.now()) {
  const discount = Number(item?.discount) || 0
  if (discount <= 0) return 0
  const endsAt = discountEndsAtMs(item)
  if (endsAt && endsAt <= now) return 0
  const startsAt = discountStartsAtMs(item)
  if (!startsAt || startsAt <= now) return 0
  return startsAt - now
}

export function toLocalInput(value: Date | string | null | undefined) {
  const date = value instanceof Date ? value : value ? new Date(value) : null
  if (!date || !Number.isFinite(date.getTime())) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function fromLocalInput(value: string) {
  if (!value) return null
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date : null
}

export function defaultDiscountRange(now = new Date()) {
  return { start: toLocalInput(now), end: endOfStartDay(now), untilOnly: true }
}

export function untilOnlyRange(end: string, now = new Date()) {
  return { start: toLocalInput(now), end, untilOnly: true as const }
}

export function rangeDurationMinutes(start: string, end: string) {
  const from = fromLocalInput(start)
  const to = fromLocalInput(end)
  if (!from || !to) return null
  return Math.round((to.getTime() - from.getTime()) / 60000)
}

export function discountRangeDays(start: string, end: string) {
  const from = fromLocalInput(start)
  const to = fromLocalInput(end)
  if (!from || !to) return 0
  const startDay = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()
  const endDay = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime()
  return Math.round((endDay - startDay) / 86400000) + 1
}

export function toIsoRange(start: string, end: string, untilOnly = false) {
  const from = untilOnly ? new Date() : fromLocalInput(start)
  if (!from) return null
  const to = fromLocalInput(end) || (untilOnly ? fromLocalInput(start) : fromLocalInput(endOfStartDay(from)))
  if (!to) return null
  if (to.getTime() <= from.getTime()) {
    to.setTime(from.getTime() + 60 * 60 * 1000)
  }
  return { discountStartsAt: from.toISOString(), discountEndsAt: to.toISOString() }
}

export function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  if (days > 0) return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

export function cartSalePrice(menuItem: string, fallback: number, menus: MenuItem[], now = Date.now()) {
  const menu = menus.find((item) => item._id === menuItem)
  return menu ? salePrice(menu, now) : Number(fallback) || 0
}

export function durationParts(totalMinutes?: number) {
  const minutes = Math.max(0, Math.round(Number(totalMinutes) || 0))
  return {
    hours: minutes ? String(Math.floor(minutes / 60)) : '',
    minutes: minutes ? String(minutes % 60) : '',
  }
}

export function durationMinutes(hours: string, minutes: string) {
  const hourValue = hours.trim() === '' ? 0 : Number(hours)
  const minuteValue = minutes.trim() === '' ? 0 : Number(minutes)
  if (!Number.isFinite(hourValue) || !Number.isFinite(minuteValue) || hourValue < 0 || minuteValue < 0) return null
  return Math.round(hourValue * 60 + minuteValue)
}
