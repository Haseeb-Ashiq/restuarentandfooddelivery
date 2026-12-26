import { stepTime, timelineSteps, normalizeStatus } from '../lib/orderFlow'
import { when } from '../lib/format'
import type { Order } from '../types'
import { muted } from '../ui'
import { statusLabel, useI18n } from '../i18n/LanguageContext'

export function OrderTimeline({ order }: { order: Order }) {
  const { t } = useI18n()
  const steps = timelineSteps(order.orderType)
  const current = normalizeStatus(order)
  const finished = order.status === 'completed'
  const currentIndex = Math.max(0, steps.indexOf(current))

  return (
    <ol className="grid gap-0">
      {steps.map((step, index) => {
        const done = finished || index < currentIndex
        const active = !finished && index === currentIndex
        const reached = done || active
        const time = reached ? stepTime(order, step) : undefined
        return (
          <li key={step} className="grid grid-cols-[1.25rem_1fr] gap-3">
            <div className="flex flex-col items-center">
              <span
                className={`mt-1 size-3.5 rounded-full border ${
                  reached ? 'border-ember bg-ember' : 'border-line bg-paper'
                }`}
              />
              {index < steps.length - 1 && (
                <span className={`w-px flex-1 ${done ? 'bg-ember' : 'bg-line'}`} />
              )}
            </div>
            <div className={`pb-4 ${index === steps.length - 1 ? 'pb-0' : ''}`}>
              <p className={`capitalize ${active ? 'font-medium text-ink' : reached ? 'text-ink' : muted}`}>{statusLabel(t, step)}</p>
              <p className={`${muted} text-sm`}>
                {active ? t('currentStep') : reached ? (time ? when(time) : t('done')) : t('waiting')}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
