import { Dialog } from './Layout'
import { useI18n } from '../i18n/LanguageContext'
import { btnDanger, btnGhost, muted, stack } from '../ui'

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useI18n()
  return (
    <Dialog title={title} open={open} onClose={busy ? () => undefined : onCancel}>
      <div className={stack}>
        <p className={muted}>{message}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button className={btnGhost} type="button" disabled={busy} onClick={onCancel}>
            {t('cancel')}
          </button>
          <button className={btnDanger} type="button" disabled={busy} onClick={onConfirm}>
            {confirmLabel ?? t('delete')}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
