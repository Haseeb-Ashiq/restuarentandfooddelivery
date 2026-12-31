import type { HouseCurrency } from '../types'

let formatLocale = 'en-US'
let formatCurrency: HouseCurrency = 'USD'

export const houseCurrencies: HouseCurrency[] = ['USD', 'PKR', 'SAR']

export function isHouseCurrency(value?: string): value is HouseCurrency {
  return houseCurrencies.includes(value as HouseCurrency)
}

export function setFormatLocale(lang: 'en' | 'ar' | 'ur') {
  formatLocale = lang === 'ar' ? 'ar' : lang === 'ur' ? 'ur-PK' : 'en-US'
}

export function setFormatCurrency(currency?: string) {
  formatCurrency = isHouseCurrency(currency) ? currency : 'USD'
}

export function currentCurrency() {
  return formatCurrency
}

export function money(value: number) {
  return new Intl.NumberFormat(formatLocale, {
    style: 'currency',
    currency: formatCurrency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

export function mediaUrl(url?: string) {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/')) return url
  return `http://${url}`
}

export function readCount(count: unknown) {
  if (typeof count === 'number') return count
  if (Array.isArray(count) && count[0] && typeof count[0] === 'object' && 'count' in count[0]) {
    return Number((count[0] as { count: number }).count) || 0
  }
  return 0
}

export function categoryId(category: { _id: string } | string | undefined) {
  if (!category) return ''
  return typeof category === 'string' ? category : category._id
}

export function shortId(value?: string) {
  if (!value) return '—'
  return value.slice(-6).toUpperCase()
}

export function displayOrderNumber(value?: string) {
  if (!value) return '—'
  return /^\d+-(dinein|takeaway|delivery)$/i.test(value) ? value : value.slice(0, 8)
}

export function when(value?: string) {
  if (!value) return '—'
  return new Intl.DateTimeFormat(formatLocale, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

export function formatAddress(address?: { line1?: string; area?: string; city?: string; notes?: string }) {
  if (!address?.line1) return ''
  return [address.line1, address.area, address.city, address.notes].filter(Boolean).join(', ')
}

export function refName(
  value: string | { _id?: string; name?: string; tableNumber?: string } | undefined,
  fallback = '—',
) {
  if (!value) return fallback
  if (typeof value === 'string') return shortId(value)
  return value.name || value.tableNumber || shortId(value._id)
}
