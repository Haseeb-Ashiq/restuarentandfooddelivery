import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Dialog, Field } from '../components/Layout'
import { ImageSourceField } from '../components/MediaPicker'
import { BusyOverlay, ButtonBusy, PageSpinner, Spinner } from '../components/Spinner'
import { mediaUrl } from '../lib/format'
import { splitPicked, type PickedImage } from '../lib/mediaLibrary'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import {
  clearCatalogError,
  createCategory,
  loadCatalog,
  removeCategory,
  saveCategory,
} from '../store/slices/catalogSlice'
import { staffCan } from '../lib/privileges'
import { useI18n } from '../i18n/LanguageContext'
import type { Category } from '../types'
import { alert, btn, btnGhost, btnSmall, empty, grid, kicker, muted, panel, pill, sheet, stack, title } from '../ui'

type ViewMode = 'list' | 'cards'

const VIEW_KEY = 'rf_category_view'

function readViewMode(): ViewMode {
  return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'cards'
}

function IconButton({
  label,
  active,
  danger,
  busy,
  disabled,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  danger?: boolean
  busy?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled || busy}
      onClick={onClick}
      className={`grid size-9 cursor-pointer place-items-center rounded-full border disabled:cursor-wait disabled:opacity-60 ${
        danger
          ? 'border-red-200 text-danger'
          : active
            ? 'border-ink bg-ink text-cream'
            : 'border-line bg-transparent text-ink'
      }`}
    >
      {busy ? <Spinner size="sm" /> : children}
    </button>
  )
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M8 7h12M8 12h12M8 17h12" />
      <path d="M4 7h.01M4 12h.01M4 17h.01" />
    </svg>
  )
}

function CardsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="4" width="7" height="7" rx="1.2" />
      <rect x="13" y="4" width="7" height="7" rx="1.2" />
      <rect x="4" y="13" width="7" height="7" rx="1.2" />
      <rect x="13" y="13" width="7" height="7" rx="1.2" />
    </svg>
  )
}

function EyeIcon({ off }: { off?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.6" />
      {off && <path d="M4 20 20 4" />}
    </svg>
  )
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 20h4l11-11-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M5 7h14M10 7V5h4v2M8 7l.8 12h6.4L16 7" />
    </svg>
  )
}

function CategoryPhoto({ category, className }: { category: Category; className: string }) {
  const photo = mediaUrl(category.image?.url)
  const [failed, setFailed] = useState(false)

  if (!photo || failed) {
    return (
      <div className={`grid place-items-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-2xl text-ink-soft ${className}`}>
        {category.name.slice(0, 1)}
      </div>
    )
  }

  return <img className={`object-cover ${className}`} src={photo} alt={category.name} onError={() => setFailed(true)} />
}

function CategoryActions({
  category,
  onEdit,
  onDelete,
}: {
  category: Category
  onEdit: (category: Category) => void
  onDelete: (category: Category) => void
}) {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const { saving, busyId } = useAppSelector((state) => state.catalog)
  const hidden = category.isActive === false
  const canEdit = staffCan(staff, 'categories', 'edit')
  const canDelete = staffCan(staff, 'categories', 'delete')
  const rowBusy = saving && busyId === category._id

  return (
    <div className="flex items-center gap-2">
      {canEdit && (
      <IconButton label={t('editNamed', { name: category.name })} disabled={saving} onClick={() => onEdit(category)}>
        <PencilIcon />
      </IconButton>
      )}
      {canEdit && (
      <IconButton
        label={hidden ? t('showNamed', { name: category.name }) : t('hideNamed', { name: category.name })}
        busy={rowBusy}
        disabled={saving}
        onClick={() => dispatch(saveCategory({ id: category._id, body: { isActive: hidden } }))}
      >
        <EyeIcon off={hidden} />
      </IconButton>
      )}
      {canDelete && (
      <IconButton
        label={t('deleteNamed', { name: category.name })}
        danger
        busy={rowBusy}
        disabled={saving}
        onClick={() => onDelete(category)}
      >
        <TrashIcon />
      </IconButton>
      )}
    </div>
  )
}

export function CategoriesPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const { categories, saving, busyId, status, error } = useAppSelector((state) => state.catalog)
  const canCreate = staffCan(staff, 'categories', 'create')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [view, setView] = useState<ViewMode>(readViewMode)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [image, setImage] = useState<PickedImage | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null)

  useEffect(() => {
    void dispatch(loadCatalog())
  }, [dispatch])

  function changeView(next: ViewMode) {
    setView(next)
    localStorage.setItem(VIEW_KEY, next)
  }

  function closeModal() {
    setOpen(false)
    setEditing(null)
    setName('')
    setDescription('')
    setImage(null)
  }

  function openAdd() {
    setEditing(null)
    setName('')
    setDescription('')
    setImage(null)
    setOpen(true)
  }

  function openEdit(category: Category) {
    setEditing(category)
    setName(category.name)
    setDescription(category.description ?? '')
    setImage(null)
    setOpen(true)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const picked = image ? splitPicked([image]) : { files: [], mediaUrls: [], mediaName: undefined }
    if (editing) {
      const result = await dispatch(
        saveCategory({
          id: editing._id,
          body: { name, description },
          image: picked.files[0] ?? null,
          mediaUrl: picked.mediaUrls[0],
          mediaName: picked.mediaName,
        }),
      )
      if (saveCategory.fulfilled.match(result)) closeModal()
      return
    }
    if (!image) return
    const result = await dispatch(
      createCategory({
        name,
        description,
        image: picked.files[0] ?? null,
        mediaUrl: picked.mediaUrls[0],
        mediaName: picked.mediaName,
      }),
    )
    if (createCategory.fulfilled.match(result)) closeModal()
  }

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>{t('menu')}</p>
          <h2 className={title}>{t('categories')}</h2>
        </div>
        <div className="flex items-center gap-2">
          <IconButton label={t('listView')} active={view === 'list'} onClick={() => changeView('list')}>
            <ListIcon />
          </IconButton>
          <IconButton label={t('cardView')} active={view === 'cards'} onClick={() => changeView('cards')}>
            <CardsIcon />
          </IconButton>
          {canCreate && (
          <button className={btn} disabled={saving} onClick={openAdd}>
            {t('addCategory')}
          </button>
          )}
        </div>
      </div>
      {error && (
        <p className={alert}>
          {error}{' '}
          <button className={`${btnGhost} ${btnSmall}`} onClick={() => dispatch(clearCatalogError())}>
            {t('dismiss')}
          </button>
        </p>
      )}
      {status === 'loading' && categories.length === 0 ? (
        <PageSpinner label={t('loadingCategories')} />
      ) : categories.length === 0 ? (
        <p className={empty}>{t('noCategoriesYet')}</p>
      ) : view === 'list' ? (
        <div className={`${panel} overflow-x-auto`}>
          <table className={sheet}>
            <thead>
              <tr>
                <th>{t('photo')}</th>
                <th>{t('name')}</th>
                <th>{t('status')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category._id}>
                  <td>
                    <CategoryPhoto category={category} className="size-14 rounded-xl" />
                  </td>
                  <td>
                    <strong>{category.name}</strong>
                    <div className={muted}>{category.description}</div>
                  </td>
                  <td>
                    <span className={pill(category.isActive === false ? 'cancelled' : 'available')}>
                      {category.isActive === false ? t('hidden') : t('shown')}
                    </span>
                  </td>
                  <td>
                    <CategoryActions category={category} onEdit={openEdit} onDelete={setPendingDelete} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={grid}>
          {categories.map((category) => (
            <article key={category._id} className="overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_18px_50px_rgba(28,20,16,0.08)]">
              <CategoryPhoto category={category} className="h-40 w-full" />
              <div className="grid gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <strong>{category.name}</strong>
                    <p className={`${muted} mt-1 text-sm`}>{category.description || t('noDescription')}</p>
                  </div>
                  <span className={pill(category.isActive === false ? 'cancelled' : 'available')}>
                    {category.isActive === false ? t('hidden') : t('shown')}
                  </span>
                </div>
                <CategoryActions category={category} onEdit={openEdit} onDelete={setPendingDelete} />
              </div>
            </article>
          ))}
        </div>
      )}
      <Dialog title={editing ? t('editCategory') : t('addCategory')} open={open} onClose={closeModal}>
        <form className={stack} onSubmit={onSubmit}>
          <Field label={t('name')}>
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </Field>
          {editing && (
            <div className="flex items-center gap-3">
              <CategoryPhoto category={editing} className="size-16 rounded-xl" />
              <p className={muted}>{t('currentPhotoReplace')}</p>
            </div>
          )}
          <ImageSourceField
            label={editing ? t('replacePhoto') : t('photo')}
            images={image ? [image] : []}
            required={!editing}
            inputKey={editing?._id ?? 'new'}
            onChange={(images) => setImage(images[0] ?? null)}
          />
          <Field label={t('description')}>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} />
          </Field>
          <button className={`${btn} w-fit`} disabled={saving}>
            <ButtonBusy busy={saving} idle={editing ? t('saveChanges') : t('addCategory')} busyLabel={t('saving')} />
          </button>
        </form>
      </Dialog>
      <BusyOverlay show={saving} label={busyId ? t('updating') : t('saving')} />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={t('confirmDelete')}
        message={t('confirmDeleteNamed', { name: pendingDelete?.name ?? '' })}
        busy={saving}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return
          void dispatch(removeCategory(pendingDelete._id)).then((result) => {
            if (removeCategory.fulfilled.match(result)) setPendingDelete(null)
          })
        }}
      />
    </div>
  )
}
