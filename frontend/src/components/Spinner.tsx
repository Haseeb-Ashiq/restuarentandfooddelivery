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
  return (
    <span className="inline-flex items-center gap-2" role="status" aria-live="polite">
      <span className={`rf-spinner ${sizes[size]} ${light ? 'rf-spinner-light' : ''}`} aria-hidden="true">
        <span />
        <span />
      </span>
      {label && <span className={size === 'sm' ? 'text-sm' : 'text-bark'}>{label}</span>}
      {!label && <span className="sr-only">Loading</span>}
    </span>
  )
}

export function PageSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="grid min-h-48 place-items-center py-10">
      <div className="grid justify-items-center gap-3">
        <Spinner size="lg" />
        <p className="text-sm tracking-wide text-bark">{label}</p>
      </div>
    </div>
  )
}

export function BusyOverlay({ show, label = 'Saving…' }: { show: boolean; label?: string }) {
  if (!show) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#1c1410]/35 backdrop-blur-[2px]">
      <div className="grid justify-items-center gap-3 rounded-3xl border border-line bg-paper px-8 py-6 shadow-[0_24px_60px_rgba(28,20,16,0.18)]">
        <Spinner size="lg" />
        <p className="text-sm font-medium tracking-wide text-ink">{label}</p>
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
