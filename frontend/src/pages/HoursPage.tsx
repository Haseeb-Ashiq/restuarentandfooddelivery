import { HouseHours } from '../components/HouseHours'
import { useI18n } from '../i18n/LanguageContext'
import { kicker, muted, page, stack, title } from '../ui'

export function HoursPage({ framed = true }: { framed?: boolean }) {
  const { t } = useI18n()

  return (
    <div className={framed ? page : stack}>
      <p className={kicker}>{t('house')}</p>
      <h2 className={title}>{t('timetable')}</h2>
      <p className={muted}>{t('hoursReadOnly')}</p>
      <div className="mt-4 max-w-xl">
        <HouseHours headed={false} />
      </div>
    </div>
  )
}
