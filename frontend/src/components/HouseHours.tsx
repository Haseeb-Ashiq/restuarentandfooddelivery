import { DAY_KEYS, WEEK_ORDER, houseDay, isHouseOpen, normalizeHours } from '../lib/hours'
import { useNow } from '../lib/useNow'
import { useI18n } from '../i18n/LanguageContext'
import { useSettings } from '../settings/SettingsContext'
import { muted, panel } from '../ui'

export function HouseHours({
  compact = false,
  tone = 'light',
  headed = true,
}: {
  compact?: boolean
  tone?: 'light' | 'dark'
  headed?: boolean
}) {
  const { t } = useI18n()
  const { settings } = useSettings()
  const now = useNow()
  const hours = normalizeHours(settings.hours)
  const today = houseDay(new Date(now))
  const open = isHouseOpen(hours, new Date(now))
  const dark = tone === 'dark'
  const row = dark ? 'border-white/10' : 'border-line'
  const todayRow = dark ? 'bg-white/10' : 'bg-cream'
  const hint = dark ? 'text-[#f7f1e8]/75' : muted

  return (
    <section className={compact ? 'grid gap-2' : `${panel} grid gap-3`}>
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {headed ? (
            <h3 className={`font-serif ${compact ? 'text-xl' : 'text-2xl'} font-medium`}>{t('timetable')}</h3>
          ) : (
            <span />
          )}
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${open ? 'bg-moss text-olive' : 'bg-[#f8e8e2] text-[#6e2616]'}`}>
            {open ? t('deliveryOpenNow') : t('deliveryClosedNow')}
          </span>
        </div>
        {headed && !compact && <p className={`${hint} text-sm`}>{t('hoursViewLead')}</p>}
      </div>
      <ul className="grid gap-1">
        {WEEK_ORDER.map((day) => {
          const entry = hours[day]
          const isToday = day === today
          return (
            <li
              key={day}
              className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${row} ${isToday ? todayRow : ''}`}
            >
              <span className="font-medium">{t(DAY_KEYS[day])}</span>
              <span className={hint}>
                {entry.closed ? t('closedDay') : `${entry.open} – ${entry.close}`}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
