import { useI18n } from '../i18n/LanguageContext'

type SpinnerSize = 'sm' | 'md' | 'lg'

const sizes: Record<SpinnerSize, string> = {
  sm: 'size-4',
  md: 'size-10',
  lg: 'size-14',
}

export function Spinner({
  size = 'md',
  label,
  light,
}: {
  size?: SpinnerSize
  label?: string
  light?: boolean
}) {
  const { t } = useI18n()
  return (
    <span className="inline-flex items-center gap-2" role="status" aria-live="polite">
      <span className={`rf-spinner ${sizes[size]} ${light ? 'rf-spinner-light' : ''}`} aria-hidden="true">
        <span />
        <span />
      </span>
      {label && <span className={size === 'sm' ? 'text-sm' : 'text-bark'}>{label}</span>}
      {!label && <span className="sr-only">{t('loading')}</span>}
    </span>
  )
}

export function PageSpinner({ label }: { label?: string }) {
  const { t } = useI18n()
  const text = label ?? t('loadingEllipsis')
  return (
    <div className="grid min-h-48 place-items-center py-10">
      <div className="grid justify-items-center gap-3">
        <Spinner size="lg" />
        <p className="text-sm tracking-wide text-bark">{text}</p>
      </div>
    </div>
  )
}

export function BusyOverlay({ show, label }: { show: boolean; label?: string }) {
  const { t } = useI18n()
  if (!show) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#1c1410]/35 backdrop-blur-[2px]">
      <div className="grid justify-items-center gap-3 rounded-3xl border border-line bg-paper px-8 py-6 shadow-[0_24px_60px_rgba(28,20,16,0.18)]">
        <Spinner size="lg" />
        <p className="text-sm font-medium tracking-wide text-ink">{label ?? t('saving')}</p>
      </div>
    </div>
  )
}

export function ButtonBusy({
  busy,
  idle,
  busyLabel,
  light = true,
}: {
  busy: boolean
  idle: string
  busyLabel?: string
  light?: boolean
}) {
  if (!busy) return idle
  return (
    <>
      <Spinner size="sm" light={light} />
      {busyLabel ?? idle}
    </>
  )
}
