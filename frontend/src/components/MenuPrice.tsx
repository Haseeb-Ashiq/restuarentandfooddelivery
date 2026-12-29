import { money } from '../lib/format'
import {
  discountOf,
  formatCountdown,
  hasDiscount,
  listedDiscount,
  listedSalePrice,
  remainingDiscountMs,
  salePrice,
  upcomingDiscountMs,
} from '../lib/menuPrice'
import { useNow } from '../lib/useNow'
import { useI18n } from '../i18n/LanguageContext'
import type { MenuItem } from '../types'

export function MenuPrice({
  item,
  className = '',
  size = 'md',
  liveOnly = false,
}: {
  item: Pick<MenuItem, 'price' | 'discount' | 'discountStartsAt' | 'discountEndsAt'>
  className?: string
  size?: 'sm' | 'md'
  liveOnly?: boolean
}) {
  const { t } = useI18n()
  const now = useNow()
  const original = Number(item.price) || 0
  const upcoming = upcomingDiscountMs(item, now)
  const live = hasDiscount(item, now)
  const listed = listedDiscount(item, now)
  const showSale = liveOnly ? live : listed > 0
  if (!showSale) {
    if (upcoming > 0) {
      return (
        <span className={`inline-flex flex-col items-end leading-tight ${className}`}>
          <span>{money(original)}</span>
          <span className={`${size === 'sm' ? 'text-[0.65rem]' : 'text-xs'} font-sans tabular-nums text-bark`}>
            {t('discountStartsIn', { time: formatCountdown(upcoming) })}
          </span>
        </span>
      )
    }
    return <span className={className}>{money(original)}</span>
  }
  const remaining = remainingDiscountMs(item, now)
  const percent = live ? discountOf(item, now) : listed
  const current = live ? salePrice(item, now) : listedSalePrice(item, now)
  return (
    <span className={`inline-flex flex-col items-end leading-tight ${className}`}>
      <span>{money(current)}</span>
      <span className={`${size === 'sm' ? 'text-[0.7rem]' : 'text-sm'} font-sans font-normal text-bark line-through`}>
        {money(original)}
      </span>
      <span className={`${size === 'sm' ? 'text-[0.65rem]' : 'text-xs'} font-sans font-medium text-ember-deep`}>
        {t('discountOff', { percent })}
      </span>
      {upcoming > 0 && (
        <span className={`${size === 'sm' ? 'text-[0.65rem]' : 'text-xs'} font-sans tabular-nums text-bark`}>
          {t('discountStartsIn', { time: formatCountdown(upcoming) })}
        </span>
      )}
      {remaining > 0 && (
        <span className={`${size === 'sm' ? 'text-[0.65rem]' : 'text-xs'} font-sans tabular-nums text-bark`}>
          {t('discountEndsIn', { time: formatCountdown(remaining) })}
        </span>
      )}
    </span>
  )
}
