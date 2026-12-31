import { Logo } from './Logo'
import { paymentLabel } from './PaymentPicker'
import { displayOrderNumber, formatAddress, money, refName, when } from '../lib/format'
import { orderTypeLabel, statusLabel, useI18n } from '../i18n/LanguageContext'
import { useSettings } from '../settings/SettingsContext'
import type { Order } from '../types'
import { btn, muted } from '../ui'

export function OrderReceipt({ order }: { order: Order }) {
  const { t } = useI18n()
  const { settings } = useSettings()
  const guest = order.guestName || (typeof order.customer === 'object' ? order.customer?.name : '') || t('walkIn')
  const phone = order.guestPhone || ''
  const gstRate = Number(settings.gst) || 0
  const gstAmount = Math.round(order.subtotal * gstRate) / 100
  const grandTotal = Math.round((order.subtotal + gstAmount) * 100) / 100

  return (
    <article className="order-receipt mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_18px_50px_rgba(28,20,16,0.08)]">
      <div className="border-b border-dashed border-line bg-ink px-5 py-5 text-cream">
        <div className="flex items-start justify-between gap-3">
          <Logo light size="sm" />
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs uppercase tracking-[0.14em] text-gold">
            {t('receipt')}
          </span>
        </div>
        <p className="mt-3 text-sm text-cream/70">{settings.address || t('lanternStreet')}</p>
      </div>
      <div className="grid gap-4 px-5 py-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className={`${muted} text-xs uppercase tracking-[0.14em]`}>{t('orderId')}</p>
            <strong className="font-serif text-3xl font-medium tracking-tight">{displayOrderNumber(order.orderNumber)}</strong>
          </div>
          <span className="rounded-full bg-cream px-2.5 py-1 text-xs capitalize">{statusLabel(t, order.status)}</span>
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
          <div>
            <dt className={muted}>{t('when')}</dt>
            <dd>{when(order.createdAt)}</dd>
          </div>
          <div>
            <dt className={muted}>{t('type')}</dt>
            <dd>{orderTypeLabel(t, order.orderType)}</dd>
          </div>
          <div>
            <dt className={muted}>{t('guest')}</dt>
            <dd>{guest}</dd>
          </div>
          <div>
            <dt className={muted}>{t('phone')}</dt>
            <dd>{phone || '—'}</dd>
          </div>
          {order.orderType === 'dine-in' && (
            <div className="col-span-2">
              <dt className={muted}>{t('table')}</dt>
              <dd>{refName(order.table, t('noTable'))}</dd>
            </div>
          )}
          {order.orderType === 'delivery' && order.deliveryAddress?.line1 && (
            <div className="col-span-2">
              <dt className={muted}>{t('deliveryAddress')}</dt>
              <dd>{formatAddress(order.deliveryAddress)}</dd>
            </div>
          )}
          {order.paymentMethod && (
            <div className="col-span-2">
              <dt className={muted}>{t('payment')}</dt>
              <dd>{paymentLabel(t, order.paymentMethod)}</dd>
            </div>
          )}
        </dl>
        <div className="border-y border-dashed border-line py-3">
          <div className={`${muted} mb-2 grid grid-cols-[1fr_auto_auto] gap-3 text-xs uppercase tracking-[0.12em]`}>
            <span>{t('items')}</span>
            <span>{t('qty')}</span>
            <span className="text-end">{t('amount')}</span>
          </div>
          <div className="grid gap-2">
            {order.items.map((item, index) => (
              <div className="grid grid-cols-[1fr_auto_auto] items-start gap-3 text-sm" key={`${item.name}-${index}`}>
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className={`${muted} text-xs`}>{money(item.unitPrice)}</p>
                </div>
                <span>{item.quantity}</span>
                <span className="min-w-16 text-end">{money(item.subtotal ?? item.unitPrice * item.quantity)}</span>
              </div>
            ))}
          </div>
        </div>
        {gstRate > 0 && (
          <div className="grid gap-1 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className={muted}>{t('subtotal')}</span>
              <span>{money(order.subtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className={muted}>{t('gstLine', { rate: gstRate })}</span>
              <span>{money(gstAmount)}</span>
            </div>
          </div>
        )}
        <div className="flex items-end justify-between gap-3">
          <span className={muted}>{t('total')}</span>
          <strong className="font-serif text-3xl font-medium">{money(gstRate > 0 ? grandTotal : order.subtotal)}</strong>
        </div>
        {order.cancelReason && <p className="text-sm text-danger">{order.cancelReason}</p>}
        <p className={`${muted} text-center text-sm`}>{t('receiptThanksNamed', { name: settings.name })}</p>
        <button type="button" className={`${btn} print:hidden`} onClick={() => window.print()}>
          {t('printReceipt')}
        </button>
      </div>
    </article>
  )
}
