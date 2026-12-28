import { useI18n } from '../i18n/LanguageContext'
import type { PaymentMethod } from '../types'
import { muted } from '../ui'

const OPTIONS: { id: PaymentMethod; title: 'cashOnDelivery' | 'jazzcashCard'; hint: 'cashOnDeliveryHint' | 'jazzcashCardHint' }[] = [
  { id: 'cod', title: 'cashOnDelivery', hint: 'cashOnDeliveryHint' },
  { id: 'jazzcash', title: 'jazzcashCard', hint: 'jazzcashCardHint' },
]

export function PaymentPicker({
  value,
  onChange,
}: {
  value: PaymentMethod | ''
  onChange: (value: PaymentMethod) => void
}) {
  const { t } = useI18n()

  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-medium">{t('payment')}</legend>
      <p className={`${muted} text-sm`}>{t('paymentLead')}</p>
      <div className="grid gap-2">
        {OPTIONS.map((option) => {
          const selected = value === option.id
          return (
            <label
              key={option.id}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
                selected
                  ? 'border-ember bg-[#f8e8e2] shadow-[0_10px_24px_rgba(196,81,44,0.12)]'
                  : 'border-line bg-cream/70 hover:border-ember/40'
              }`}
            >
              <input
                className="sr-only"
                type="checkbox"
                checked={selected}
                onChange={() => onChange(option.id)}
              />
              <span
                aria-hidden
                className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border text-xs font-semibold ${
                  selected ? 'border-ember bg-ember text-white' : 'border-line bg-white text-transparent'
                }`}
              >
                ✓
              </span>
              <span>
                <strong className="block">{t(option.title)}</strong>
                <span className={`${muted} text-sm`}>{t(option.hint)}</span>
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function paymentLabel(
  t: (key: 'cashOnDelivery' | 'jazzcashCard') => string,
  method?: PaymentMethod,
) {
  if (method === 'cod') return t('cashOnDelivery')
  if (method === 'jazzcash') return t('jazzcashCard')
  return ''
}
