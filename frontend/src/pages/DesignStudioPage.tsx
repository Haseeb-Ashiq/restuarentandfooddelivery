import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteDesign, fetchDesigns } from '../api/restaurant'
import { errorMessage } from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PageSpinner } from '../components/Spinner'
import { mediaUrl, when } from '../lib/format'
import { staffCan } from '../lib/privileges'
import { useAppSelector } from '../store/hooks'
import { useI18n } from '../i18n/LanguageContext'
import type { Design } from '../types'
import { alert, btn, btnDanger, btnGhost, btnSmall, empty, grid, kicker, muted, panel, pill, stack, title } from '../ui'

export function DesignStudioPage() {
  const { t } = useI18n()
  const staff = useAppSelector((state) => state.auth.staff)
  const canCreate = staffCan(staff, 'designs', 'create')
  const canDelete = staffCan(staff, 'designs', 'delete')
  const [designs, setDesigns] = useState<Design[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Design | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void fetchDesigns()
      .then((rows) => {
        if (!cancelled) setDesigns(rows)
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(errorMessage(reason))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function onDelete() {
    if (!pendingDelete) return
    setBusyId(pendingDelete._id)
    setError(null)
    try {
      await deleteDesign(pendingDelete._id)
      setDesigns((current) => current.filter((row) => row._id !== pendingDelete._id))
      setPendingDelete(null)
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>{t('house')}</p>
          <h2 className={title}>{t('designStudio')}</h2>
          <p className={muted}>{t('designStudioLead')}</p>
        </div>
        {canCreate && (
        <div className="flex flex-wrap gap-2">
          <Link className={btn} to="/staff/designs/new?kind=menu">
            {t('newMenuDesign')}
          </Link>
          <Link className={`${btnGhost} ${btnSmall}`} to="/staff/designs/new?kind=offer">
            {t('newOfferDesign')}
          </Link>
        </div>
        )}
      </div>
      {error && <p className={alert}>{error}</p>}
      {loading ? (
        <PageSpinner label={t('loadingDesigns')} />
      ) : designs.length === 0 ? (
        <p className={empty}>{t('noDesignsYet')}</p>
      ) : (
        <div className={grid}>
          {designs.map((design) => (
            <article key={design._id} className={`${panel} grid gap-3`}>
              <div className="overflow-hidden rounded-xl bg-[#efe2d0]">
                {design.preview ? (
                  <img className="aspect-square w-full object-cover" src={mediaUrl(design.preview)} alt={design.name} />
                ) : (
                  <div className="grid aspect-square place-items-center font-serif text-3xl text-ink-soft">{design.name.slice(0, 1)}</div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <strong>{design.name}</strong>
                <span className={pill(design.kind === 'offer' ? 'reserved' : 'available')}>
                  {design.kind === 'offer' ? t('offerDesign') : t('menuDesign')}
                </span>
              </div>
              <p className={`${muted} text-sm`}>
                {design.width} × {design.height} · {when(design.updatedAt)}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link className={`${btnGhost} ${btnSmall}`} to={`/staff/designs/${design._id}`}>
                  {t('openDesign')}
                </Link>
                {canDelete && (
                <button
                  className={btnDanger}
                  type="button"
                  disabled={busyId === design._id}
                  onClick={() => setPendingDelete(design)}
                >
                  {t('delete')}
                </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={t('confirmDelete')}
        message={t('confirmDeleteNamed', { name: pendingDelete?.name ?? '' })}
        busy={Boolean(busyId)}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void onDelete()}
      />
    </div>
  )
}
