import type { MenuItem, MenuReview } from '../types'

const REVIEWED_KEY = 'rf_order_reviews'

export function reviewCustomerId(review: MenuReview) {
  if (!review.customer) return ''
  return typeof review.customer === 'string' ? review.customer : review.customer._id ?? ''
}

export function reviewRating(review: MenuReview) {
  const value = Number(review.rating)
  return Number.isFinite(value) ? Math.min(5, Math.max(0, value)) : 0
}

export function dishReviews(item?: MenuItem | null) {
  return (item?.review ?? []).filter((entry) => entry && (entry.review || entry.rating != null))
}

export function averageRating(item?: MenuItem | null) {
  const rows = dishReviews(item)
  if (rows.length === 0) return 0
  return rows.reduce((sum, entry) => sum + reviewRating(entry), 0) / rows.length
}

function readReviewed() {
  try {
    return JSON.parse(localStorage.getItem(REVIEWED_KEY) ?? '{}') as Record<string, true>
  } catch {
    return {}
  }
}

export function hasReviewedDish(orderId: string, menuId: string) {
  return Boolean(readReviewed()[`${orderId}:${menuId}`])
}

export function markDishReviewed(orderId: string, menuId: string) {
  const next = { ...readReviewed(), [`${orderId}:${menuId}`]: true as const }
  localStorage.setItem(REVIEWED_KEY, JSON.stringify(next))
}
