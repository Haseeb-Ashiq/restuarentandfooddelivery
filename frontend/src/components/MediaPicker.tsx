import { useState } from 'react'
import { mediaUrl } from '../lib/format'
import { fileFromLibraryItem } from '../lib/mediaLibrary'
import { useMediaLibrary } from '../lib/useMediaLibrary'
import { useI18n } from '../i18n/LanguageContext'
import { btn, btnGhost, btnSmall, chip, control, empty, muted } from '../ui'
import { Dialog } from './Layout'

type SourceMode = 'computer' | 'media'

export function MediaPicker({
  open,
  multiple,
  onClose,
  onChoose,
}: {
  open: boolean
  multiple?: boolean
  onClose: () => void
  onChoose: (files: File[]) => void
}) {
  const { t } = useI18n()
  const { items, loading } = useMediaLibrary()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const visible = items.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()))

  function closePicker() {
    setQuery('')
    setSelected([])
    setError(null)
    onClose()
  }

  function toggle(id: string) {
    setSelected((current) => {
      if (!multiple) return current[0] === id ? [] : [id]
      return current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    })
  }

  async function confirm() {
    const chosen = items.filter((item) => selected.includes(item.id))
    if (chosen.length === 0) return
    setBusy(true)
    setError(null)
    try {
      const files = await Promise.all(chosen.map((item) => fileFromLibraryItem(item)))
      onChoose(files)
      closePicker()
    } catch {
      setError(t('couldNotUseMedia'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={t('chooseFromMedia')} open={open} onClose={closePicker} wide>
      <div className="grid gap-3">
        <input
          className={control}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('searchMedia')}
          aria-label={t('searchMedia')}
        />
        {error && <p className="rounded-xl bg-[#f8e8e2] px-3 py-2.5 text-[#6e2616]">{error}</p>}
        {loading && items.length === 0 ? (
          <p className={muted}>{t('loadingMedia')}</p>
        ) : visible.length === 0 ? (
          <p className={empty}>{query ? t('noMediaMatch') : t('noMediaYet')}</p>
        ) : (
          <div className="grid max-h-[min(28rem,60vh)] grid-cols-2 gap-3 overflow-auto sm:grid-cols-3">
            {visible.map((item) => {
              const active = selected.includes(item.id)
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggle(item.id)}
                  className={`overflow-hidden rounded-2xl border text-start ${
                    active ? 'border-ink ring-2 ring-ink' : 'border-line'
                  }`}
                >
                  <img className="aspect-square w-full object-cover" src={mediaUrl(item.url) || item.url} alt={item.name} />
                  <span className="block truncate px-2 py-2 text-sm">{item.name}</span>
                </button>
              )
            })}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={muted}>{t('selectedMedia', { count: selected.length })}</p>
          <button className={btn} type="button" disabled={selected.length === 0 || busy} onClick={() => void confirm()}>
            {t('useSelected')}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

export function ImageSourceField({
  label,
  multiple,
  files,
  required,
  inputKey,
  onChange,
}: {
  label: string
  multiple?: boolean
  files: File[]
  required?: boolean
  inputKey?: string
  onChange: (files: File[]) => void
}) {
  const { t } = useI18n()
  const [mode, setMode] = useState<SourceMode>('computer')
  const [pickerOpen, setPickerOpen] = useState(false)

  return (
    <div className="grid gap-2">
      <span className="text-sm text-bark">{label}</span>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={chip(mode === 'computer')} onClick={() => setMode('computer')}>
          {t('browseComputer')}
        </button>
        <button
          type="button"
          className={chip(mode === 'media')}
          onClick={() => {
            setMode('media')
            setPickerOpen(true)
          }}
        >
          {t('fromMedia')}
        </button>
      </div>
      {mode === 'computer' ? (
        <input
          key={inputKey}
          className="w-full rounded-xl border border-line bg-white px-3 py-2.5"
          type="file"
          accept="image/*"
          multiple={multiple}
          required={required && files.length === 0}
          onChange={(event) => onChange(Array.from(event.target.files ?? []))}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button className={`${btnGhost} ${btnSmall}`} type="button" onClick={() => setPickerOpen(true)}>
            {t('chooseFromMedia')}
          </button>
          {required && files.length === 0 && <span className="text-sm text-bark">{t('chooseMediaFirst')}</span>}
        </div>
      )}
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((file) => (
            <span key={`${file.name}-${file.size}-${file.lastModified}`} className="rounded-full border border-line px-3 py-1 text-sm">
              {file.name}
            </span>
          ))}
        </div>
      )}
      {pickerOpen && (
        <MediaPicker
          open={pickerOpen}
          multiple={multiple}
          onClose={() => setPickerOpen(false)}
          onChoose={onChange}
        />
      )}
    </div>
  )
}
