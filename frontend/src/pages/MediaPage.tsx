import { useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import { errorMessage } from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PageSpinner } from '../components/Spinner'
import { removeFromLibrary, uploadToLibrary, useMediaLibrary } from '../lib/useMediaLibrary'
import { mediaUrl, when } from '../lib/format'
import { type LibraryItem, type MediaSource } from '../lib/mediaLibrary'
import { staffCan } from '../lib/privileges'
import { useAppSelector } from '../store/hooks'
import { useI18n } from '../i18n/LanguageContext'
import { alert, btn, btnDanger, chip, control, empty, grid, kicker, muted, panel, pill, stack, title } from '../ui'

type Filter = 'all' | MediaSource

function sourceLabel(source: MediaSource, t: ReturnType<typeof useI18n>['t']) {
  if (source === 'upload') return t('uploadedMedia')
  if (source === 'menu') return t('menu')
  if (source === 'category') return t('category')
  return t('designs')
}

export function MediaPage() {
  const { t } = useI18n()
  const staff = useAppSelector((state) => state.auth.staff)
  const { items, loading } = useMediaLibrary()
  const canCreate = staffCan(staff, 'media', 'create')
  const canDelete = staffCan(staff, 'media', 'delete')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [preview, setPreview] = useState<LibraryItem | null>(null)
  const [pendingDelete, setPendingDelete] = useState<LibraryItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => {
      const matchesQuery = item.name.toLowerCase().includes(needle)
      const matchesFilter = filter === 'all' || item.source === filter
      return matchesQuery && matchesFilter
    })
  }, [items, query, filter])

  async function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length === 0) return
    setBusy(true)
    setError(null)
    try {
      await uploadToLibrary(files)
    } catch (caught) {
      setError(errorMessage(caught) || t('couldNotUploadMedia'))
    } finally {
      setBusy(false)
    }
  }

  async function onRemove() {
    if (!pendingDelete) return
    setBusy(true)
    setError(null)
    try {
      await removeFromLibrary(pendingDelete.id)
      if (preview?.id === pendingDelete.id) setPreview(null)
      setPendingDelete(null)
    } catch (caught) {
      setError(errorMessage(caught) || t('couldNotDeleteMedia'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>{t('house')}</p>
          <h2 className={title}>{t('media')}</h2>
          <p className={muted}>{t('mediaLead')}</p>
        </div>
        {canCreate && (
        <label className={`${btn} ${busy ? 'pointer-events-none opacity-60' : ''}`}>
          {t('uploadMedia')}
          <input className="sr-only" type="file" accept="image/*" multiple disabled={busy} onChange={(event) => void onUpload(event)} />
        </label>
        )}
      </div>
      {error && <p className={alert}>{error}</p>}
      <div className={`${panel} grid gap-3`}>
        <input
          className={control}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('searchMedia')}
          aria-label={t('searchMedia')}
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chip(filter === 'all')} onClick={() => setFilter('all')}>{t('all')}</button>
          <button type="button" className={chip(filter === 'upload')} onClick={() => setFilter('upload')}>{t('uploadedMedia')}</button>
          <button type="button" className={chip(filter === 'menu')} onClick={() => setFilter('menu')}>{t('menu')}</button>
          <button type="button" className={chip(filter === 'category')} onClick={() => setFilter('category')}>{t('categories')}</button>
          <button type="button" className={chip(filter === 'design')} onClick={() => setFilter('design')}>{t('designs')}</button>
        </div>
      </div>
      {preview && (
        <div className={`${panel} grid gap-3 md:grid-cols-[16rem_1fr]`}>
          <img className="aspect-square w-full rounded-xl object-cover" src={mediaUrl(preview.url) || preview.url} alt={preview.name} />
          <div className="grid content-start gap-2">
            <strong>{preview.name}</strong>
            <span className={pill(preview.source === 'design' ? 'reserved' : 'available')}>{sourceLabel(preview.source, t)}</span>
            {preview.createdAt && <p className={muted}>{when(preview.createdAt)}</p>}
            {canDelete && (
            <button className={`${btnDanger} w-fit`} type="button" disabled={busy} onClick={() => setPendingDelete(preview)}>
              {t('delete')}
            </button>
            )}
          </div>
        </div>
      )}
      {loading && items.length === 0 ? (
        <PageSpinner label={t('loadingMedia')} />
      ) : items.length === 0 ? (
        <p className={empty}>{t('noMediaYet')}</p>
      ) : visible.length === 0 ? (
        <p className={empty}>{t('noMediaMatch')}</p>
      ) : (
        <div className={grid}>
          {visible.map((item) => (
            <article key={item.id} className={`${panel} grid gap-3`}>
              <button type="button" className="overflow-hidden rounded-xl bg-[#efe2d0]" onClick={() => setPreview(item)}>
                <img className="aspect-square w-full object-cover" src={mediaUrl(item.url) || item.url} alt={item.name} />
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="truncate">{item.name}</strong>
                <span className={pill(item.source === 'design' ? 'reserved' : 'available')}>{sourceLabel(item.source, t)}</span>
              </div>
              {canDelete && (
              <button className={`${btnDanger} w-fit`} type="button" disabled={busy} onClick={() => setPendingDelete(item)}>
                {t('delete')}
              </button>
              )}
            </article>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={t('confirmDelete')}
        message={t('confirmDeleteNamed', { name: pendingDelete?.name ?? '' })}
        busy={busy}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void onRemove()}
      />
    </div>
  )
}
