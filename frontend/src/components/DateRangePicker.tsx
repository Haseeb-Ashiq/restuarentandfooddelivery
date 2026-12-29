import { useMemo, useState } from 'react'
import { useI18n } from '../i18n/LanguageContext'
import { fromLocalInput, toLocalInput, untilOnlyRange } from '../lib/menuPrice'
import { control, muted } from '../ui'

function ymd(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

function withDate(current: string, day: Date, fallbackTime: string) {
  const time = current.includes('T') ? current.slice(11, 16) : fallbackTime
  return `${ymd(day)}T${time}`
}

function localeFor(lang: string) {
  if (lang === 'ar') return 'ar'
  if (lang === 'ur') return 'ur-PK'
  return 'en-US'
}

export function DateRangePicker({
  start,
  end,
  untilOnly = false,
  onChange,
}: {
  start: string
  end: string
  untilOnly?: boolean
  onChange: (next: { start: string; end: string; untilOnly: boolean }) => void
}) {
  const { t, lang, dir } = useI18n()
  const locale = localeFor(lang)
  const startDate = fromLocalInput(start)
  const endDate = fromLocalInput(end)
  const [cursor, setCursor] = useState(() => startOfDay(endDate ?? startDate ?? new Date()))
  const [pickingEnd, setPickingEnd] = useState(untilOnly || Boolean(startDate && !endDate))

  const weekStart = lang === 'en' ? 0 : 6
  const weekdays = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: 'short' })
    return Array.from({ length: 7 }, (_, index) => formatter.format(new Date(2026, 7, 2 + ((weekStart + index) % 7))))
  }, [locale, weekStart])

  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(cursor)
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
  const offset = (first.getDay() - weekStart + 7) % 7
  const gridStart = addDays(first, -offset)
  const days = Array.from({ length: 42 }, (_, index) => addDays(gridStart, index))
  const today = startOfDay(new Date())
  const rangeStart = startDate ? startOfDay(startDate).getTime() : 0
  const rangeEnd = endDate ? startOfDay(endDate).getTime() : 0
  const untilStamp = untilOnly ? rangeEnd : 0
  const caseOne = untilOnly || pickingEnd

  function pickDay(day: Date) {
    const stamp = startOfDay(day).getTime()
    if (!pickingEnd || !endDate) {
      onChange(untilOnlyRange(`${ymd(day)}T23:59`))
      setPickingEnd(true)
      return
    }
    if (stamp < rangeEnd) {
      onChange(untilOnlyRange(`${ymd(day)}T${end.slice(11, 16) || '23:59'}`))
      setPickingEnd(true)
      return
    }
    const startDay = endDate
    onChange({
      start: withDate('', startDay, toLocalInput(new Date()).slice(11, 16) || '00:00'),
      end: withDate(end, day, end.slice(11, 16) || '23:59'),
      untilOnly: false,
    })
    setPickingEnd(false)
  }

  return (
    <div className="grid gap-3 rounded-2xl border border-line bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className="grid size-9 cursor-pointer place-items-center rounded-full border border-line"
          aria-label={t('prevMonth')}
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
        >
          {dir === 'rtl' ? '›' : '‹'}
        </button>
        <strong className="font-serif text-lg font-medium">{monthLabel}</strong>
        <button
          type="button"
          className="grid size-9 cursor-pointer place-items-center rounded-full border border-line"
          aria-label={t('nextMonth')}
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
        >
          {dir === 'rtl' ? '‹' : '›'}
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`${muted} text-sm`}>
          {!endDate ? t('discountPickStart') : caseOne ? t('discountEndOptional') : t('discountPickRange')}
        </p>
        {!caseOne && endDate && (
          <button
            type="button"
            className="cursor-pointer text-sm text-ember-deep"
            onClick={() => {
              onChange(untilOnlyRange(start || end))
              setPickingEnd(true)
            }}
          >
            {t('discountClearEnd')}
          </button>
        )}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-bark">
        {weekdays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const stamp = startOfDay(day).getTime()
          const inMonth = day.getMonth() === cursor.getMonth()
          const selectedStart = !untilOnly && rangeStart === stamp
          const selectedEnd = rangeEnd === stamp
          const selectedUntil = untilStamp === stamp
          const inRange = Boolean(!untilOnly && rangeStart && rangeEnd && stamp > rangeStart && stamp < rangeEnd)
          const past = stamp < today.getTime() && stamp !== rangeStart && stamp !== rangeEnd
          return (
            <button
              key={ymd(day)}
              type="button"
              disabled={past}
              onClick={() => pickDay(day)}
              className={`h-9 cursor-pointer rounded-lg text-sm disabled:cursor-not-allowed disabled:opacity-35 ${
                selectedStart || selectedEnd || selectedUntil
                  ? 'bg-ember text-white'
                  : inRange
                    ? 'bg-[#f8e8e2] text-ember-deep'
                    : inMonth
                      ? 'text-ink hover:bg-cream'
                      : 'text-bark/50 hover:bg-cream'
              }`}
            >
              {day.getDate()}
            </button>
          )
        })}
      </div>
      {caseOne ? (
        <label className="grid gap-1 text-sm">
          <span className={muted}>{t('discountEndTime')}</span>
          <input
            className={control}
            type="time"
            value={end.slice(11, 16)}
            disabled={!endDate}
            onChange={(event) => endDate && onChange(untilOnlyRange(`${ymd(endDate)}T${event.target.value}`))}
          />
          <span className={`${muted} text-xs`}>{t('discountStartsNow')}</span>
        </label>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">
            <span className={muted}>{t('discountStartTime')}</span>
            <input
              className={control}
              type="time"
              value={start.slice(11, 16)}
              disabled={!startDate}
              onChange={(event) => startDate && onChange({ start: `${ymd(startDate)}T${event.target.value}`, end, untilOnly: false })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className={muted}>{t('discountEndTime')}</span>
            <input
              className={control}
              type="time"
              value={end.slice(11, 16)}
              disabled={!endDate}
              onChange={(event) => endDate && onChange({ start, end: `${ymd(endDate)}T${event.target.value}`, untilOnly: false })}
            />
          </label>
        </div>
      )}
    </div>
  )
}
