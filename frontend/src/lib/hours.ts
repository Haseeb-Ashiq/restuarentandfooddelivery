import type { HouseDayHours } from '../types'
import type { MessageKey } from '../i18n/messages'

export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]
export const DAY_KEYS: MessageKey[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export function defaultDay(day: number): HouseDayHours {
  return { day, closed: false, open: '11:00', close: '23:00' }
}

export function defaultHours(): HouseDayHours[] {
  return Array.from({ length: 7 }, (_, day) => defaultDay(day))
}

export function normalizeHours(raw?: HouseDayHours[] | null): HouseDayHours[] {
  const source = Array.isArray(raw) ? raw : []
  return defaultHours().map((fallback) => {
    const incoming = source.find((entry) => Number(entry?.day) === fallback.day) || source[fallback.day]
    const openRaw = String(incoming?.open || '').trim().slice(0, 5)
    const closeRaw = String(incoming?.close || '').trim().slice(0, 5)
    const open = TIME_RE.test(openRaw) ? openRaw : fallback.open
    const close = TIME_RE.test(closeRaw) ? closeRaw : fallback.close
    return {
      day: fallback.day,
      closed: incoming?.closed === true,
      open,
      close,
    }
  })
}

export function hoursAreValid(hours: HouseDayHours[]) {
  return normalizeHours(hours).every((entry) => entry.closed || (TIME_RE.test(entry.open) && TIME_RE.test(entry.close) && entry.open !== entry.close))
}

const HOUSE_TZ = 'Asia/Karachi'

function minutesOf(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function zonedNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: HOUSE_TZ,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const weekday = parts.find((part) => part.type === 'weekday')?.value
  const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0)
  const minute = Number(parts.find((part) => part.type === 'minute')?.value || 0)
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
  return { day: weekday && dayMap[weekday] !== undefined ? dayMap[weekday] : date.getDay(), minutes: hour * 60 + minute }
}

export function houseDay(date = new Date()) {
  return zonedNow(date).day
}

export function isHouseOpen(hours?: HouseDayHours[] | null, date = new Date()) {
  const schedule = normalizeHours(hours)
  const now = zonedNow(date)
  const today = schedule[now.day]
  const yesterday = schedule[(now.day + 6) % 7]

  if (yesterday && !yesterday.closed && minutesOf(yesterday.close) <= minutesOf(yesterday.open) && now.minutes < minutesOf(yesterday.close)) {
    return true
  }
  if (!today || today.closed) return false
  const open = minutesOf(today.open)
  const close = minutesOf(today.close)
  if (close > open) return now.minutes >= open && now.minutes < close
  return now.minutes >= open
}
