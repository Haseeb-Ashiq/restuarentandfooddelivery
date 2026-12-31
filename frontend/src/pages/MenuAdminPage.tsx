import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DateRangePicker } from '../components/DateRangePicker'
import { Dialog, Field } from '../components/Layout'
import { ImageSourceField } from '../components/MediaPicker'
import { splitPicked, type PickedImage } from '../lib/mediaLibrary'
import { BusyOverlay, ButtonBusy, PageSpinner, Spinner } from '../components/Spinner'
import { MenuPrice } from '../components/MenuPrice'
import { categoryId, mediaUrl, money } from '../lib/format'
import {
  defaultDiscountRange,
  discountRangeDays,
  endOfStartDay,
  fromLocalInput,
  rangeDurationMinutes,
  salePrice,
  toIsoRange,
  toLocalInput,
  untilOnlyRange,
} from '../lib/menuPrice'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { createMenu, loadCatalog, removeMenu, saveMenu } from '../store/slices/catalogSlice'
import { staffCan } from '../lib/privileges'
import { useI18n } from '../i18n/LanguageContext'
import type { MenuItem } from '../types'
import { alert, btn, btnGhost, btnSmall, chip, control, empty, grid, kicker, muted, panel, pill, sheet, stack, title } from '../ui'

type ViewMode = 'list' | 'cards'
type AvailabilityFilter = 'all' | 'available' | 'unavailable'

const VIEW_KEY = 'rf_menu_view'
const emptyForm = {
  name: '',
  description: '',
  categoryId: '',
  price: '',
  discount: '',
  discountStart: '',
  discountEnd: '',
  discountUntilOnly: false,
}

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

function StarIcon({ filled }: { filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="m12 3.6 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.9 7.2 18.5l.9-5.4L4.2 9.3l5.4-.8L12 3.6Z" />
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

function MenuPhoto({ item, className }: { item: MenuItem; className: string }) {
  const photo = mediaUrl(item.images?.[0])
  const [failed, setFailed] = useState(false)

  if (!photo || failed) {
    return (
      <div className={`grid place-items-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-2xl text-ink-soft ${className}`}>
        {item.name.slice(0, 1)}
      </div>
    )
  }

  return <img className={`object-cover object-center ${className}`} src={photo} alt={item.name} onError={() => setFailed(true)} />
}

function MenuActions({
  item,
  onEdit,
  onDelete,
}: {
  item: MenuItem
  onEdit: (item: MenuItem) => void
  onDelete: (item: MenuItem) => void
}) {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const { saving, busyId } = useAppSelector((state) => state.catalog)
  const unavailable = item.isAvailable === false
  const canEdit = staffCan(staff, 'menu', 'edit')
  const canDelete = staffCan(staff, 'menu', 'delete')
  const rowBusy = saving && busyId === item._id

  return (
    <div className="flex items-center gap-2">
      {canEdit && (
      <IconButton label={t('editNamed', { name: item.name })} disabled={saving} onClick={() => onEdit(item)}>
        <PencilIcon />
      </IconButton>
      )}
      {canEdit && (
      <IconButton
        label={unavailable ? t('markAvailableNamed', { name: item.name }) : t('markUnavailableNamed', { name: item.name })}
        busy={rowBusy}
        disabled={saving}
        onClick={() => dispatch(saveMenu({ id: item._id, body: { isAvailable: unavailable } }))}
      >
        <EyeIcon off={unavailable} />
      </IconButton>
      )}
      {canEdit && (
      <IconButton
        label={item.isFeatured ? t('unfeatureNamed', { name: item.name }) : t('featureNamed', { name: item.name })}
        active={item.isFeatured}
        busy={rowBusy}
        disabled={saving}
        onClick={() => dispatch(saveMenu({ id: item._id, body: { isFeatured: !item.isFeatured } }))}
      >
        <StarIcon filled={item.isFeatured} />
      </IconButton>
      )}
      {canDelete && (
      <IconButton
        label={t('deleteNamed', { name: item.name })}
        danger
        busy={rowBusy}
        disabled={saving}
        onClick={() => onDelete(item)}
      >
        <TrashIcon />
      </IconButton>
      )}
    </div>
  )
}

export function MenuAdminPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const { menus, categories, saving, busyId, status, error } = useAppSelector((state) => state.catalog)
  const canCreate = staffCan(staff, 'menu', 'create')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<MenuItem | null>(null)
  const [view, setView] = useState<ViewMode>(readViewMode)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState<string | null>(null)
  const [images, setImages] = useState<PickedImage[]>([])
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [availability, setAvailability] = useState<AvailabilityFilter>('all')
  const [featuredOnly, setFeaturedOnly] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<MenuItem | null>(null)
  const names = new Map(categories.map((category) => [category._id, category.name]))
  const visible = menus.filter((item) => {
    const haystack = `${item.name} ${item.description ?? ''} ${names.get(categoryId(item.category)) ?? ''}`.toLowerCase()
    const matchesQuery = haystack.includes(query.trim().toLowerCase())
    const matchesCategory = categoryFilter === 'all' || categoryId(item.category) === categoryFilter
    const matchesAvailability =
      availability === 'all' ||
      (availability === 'available' ? item.isAvailable !== false : item.isAvailable === false)
    const matchesFeatured = !featuredOnly || item.isFeatured === true
    return matchesQuery && matchesCategory && matchesAvailability && matchesFeatured
  })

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
    setForm(emptyForm)
    setFormError(null)
    setImages([])
  }

  function openAdd() {
    setEditing(null)
    setForm(emptyForm)
    setFormError(null)
    setImages([])
    setOpen(true)
  }

  function openEdit(item: MenuItem) {
    setEditing(item)
    setForm({
      name: item.name,
      description: item.description ?? '',
      categoryId: categoryId(item.category),
      price: String(item.price),
      discount: item.discount ? String(item.discount) : '',
      discountStart: item.discountStartsAt
        ? toLocalInput(item.discountStartsAt)
        : item.discountEndsAt && item.discountDurationMinutes
          ? toLocalInput(new Date(new Date(item.discountEndsAt).getTime() - item.discountDurationMinutes * 60 * 1000))
          : '',
      discountEnd: item.discountEndsAt
        ? toLocalInput(item.discountEndsAt)
        : item.discountStartsAt
          ? endOfStartDay(item.discountStartsAt)
          : '',
      discountUntilOnly: false,
    })
    setFormError(null)
    setImages([])
    setOpen(true)
  }

  function readDiscount() {
    if (form.discount.trim() === '') return 0
    const discount = Number(form.discount)
    if (!Number.isFinite(discount) || discount < 0 || discount > 100) return null
    return discount
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const discount = readDiscount()
    if (discount === null) {
      setFormError(t('invalidDiscount'))
      return
    }
    const untilOnly = Boolean(form.discountUntilOnly)
    const resolved = untilOnly
      ? untilOnlyRange(form.discountEnd || form.discountStart)
      : { start: form.discountStart, end: form.discountEnd || (form.discountStart ? endOfStartDay(form.discountStart) : '') }
    const discountEnd = resolved.end
    const duration = rangeDurationMinutes(resolved.start, discountEnd)
    const range = toIsoRange(resolved.start, discountEnd, untilOnly)
    const startAt = fromLocalInput(resolved.start)
    const endAt = fromLocalInput(discountEnd)
    if (discount > 0 && (!startAt || !range)) {
      setFormError(t('invalidDiscountDuration'))
      return
    }
    if (discount > 0 && (duration === null || duration < 1 || !endAt || endAt.getTime() <= Date.now())) {
      setFormError(t('invalidDiscountEnd'))
      return
    }
    setFormError(null)
    const picked = splitPicked(images)
    if (editing) {
      const result = await dispatch(
        saveMenu({
          id: editing._id,
          body: {
            name: form.name,
            description: form.description,
            category: form.categoryId,
            price: Number(form.price),
            discount,
            discountDurationMinutes: discount > 0 ? duration ?? 0 : 0,
            discountStartsAt: discount > 0 ? range?.discountStartsAt ?? null : null,
            discountEndsAt: discount > 0 ? range?.discountEndsAt ?? null : null,
          },
          images: picked.files,
          mediaUrls: picked.mediaUrls,
        }),
      )
      if (saveMenu.fulfilled.match(result)) closeModal()
      return
    }
    if (images.length === 0) return
    const result = await dispatch(
      createMenu({
        name: form.name,
        description: form.description,
        categoryId: form.categoryId,
        price: Number(form.price),
        discount,
        discountDurationMinutes: discount > 0 ? duration ?? 0 : 0,
        discountStartsAt: discount > 0 ? range?.discountStartsAt ?? null : null,
        discountEndsAt: discount > 0 ? range?.discountEndsAt ?? null : null,
        images: picked.files,
        mediaUrls: picked.mediaUrls,
      }),
    )
    if (createMenu.fulfilled.match(result)) closeModal()
  }

  function categoryName(item: MenuItem) {
    return names.get(categoryId(item.category)) || t('kitchen')
  }

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>{t('menu')}</p>
          <h2 className={title}>{t('dishesTitle')}</h2>
        </div>
        <div className="flex items-center gap-2">
          <IconButton label={t('listView')} active={view === 'list'} onClick={() => changeView('list')}>
            <ListIcon />
          </IconButton>
          <IconButton label={t('cardView')} active={view === 'cards'} onClick={() => changeView('cards')}>
            <CardsIcon />
          </IconButton>
          {staffCan(staff, 'designs') && (
          <Link className={`${btnGhost} ${btnSmall}`} to="/staff/designs">
            {t('designStudio')}
          </Link>
          )}
          {canCreate && (
          <button className={btn} disabled={saving} onClick={openAdd}>
            {t('addMenu')}
          </button>
          )}
        </div>
      </div>
      {error && <p className={alert}>{error}</p>}
      <div className={`${panel} grid gap-3`}>
        <input
          className={control}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('searchDishes')}
          aria-label={t('searchDishes')}
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chip(categoryFilter === 'all')} onClick={() => setCategoryFilter('all')}>
            {t('all')}
          </button>
          {categories.map((category) => (
            <button
              key={category._id}
              type="button"
              className={chip(categoryFilter === category._id)}
              onClick={() => setCategoryFilter(category._id)}
            >
              {category.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chip(availability === 'all')} onClick={() => setAvailability('all')}>
            {t('allStatus')}
          </button>
          <button type="button" className={chip(availability === 'available')} onClick={() => setAvailability('available')}>
            {t('availableLabel')}
          </button>
          <button type="button" className={chip(availability === 'unavailable')} onClick={() => setAvailability('unavailable')}>
            {t('unavailable')}
          </button>
          <button type="button" className={chip(featuredOnly)} onClick={() => setFeaturedOnly((value) => !value)}>
            {t('featured')}
          </button>
        </div>
      </div>
      {status === 'loading' && menus.length === 0 ? (
        <PageSpinner label={t('loadingDishes')} />
      ) : menus.length === 0 ? (
        <p className={empty}>{t('noDishesAddFirst')}</p>
      ) : visible.length === 0 ? (
        <p className={empty}>{t('noDishesFilter')}</p>
      ) : view === 'list' ? (
        <div className={`${panel} overflow-x-auto`}>
          <table className={sheet}>
            <thead>
              <tr>
                <th>{t('photo')}</th>
                <th>{t('dish')}</th>
                <th>{t('price')}</th>
                <th>{t('status')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => (
                <tr key={item._id}>
                  <td>
                    <MenuPhoto item={item} className="size-14 rounded-xl" />
                  </td>
                  <td>
                    <strong>{item.name}</strong>
                    <div className={muted}>{categoryName(item)}</div>
                  </td>
                  <td><MenuPrice item={item} /></td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      <span className={pill(item.isAvailable === false ? 'cancelled' : 'available')}>
                        {item.isAvailable === false ? t('unavailable') : t('availableLabel')}
                      </span>
                      {item.isFeatured && <span className={pill('ready')}>{t('featured')}</span>}
                    </div>
                  </td>
                  <td>
                    <MenuActions item={item} onEdit={openEdit} onDelete={setPendingDelete} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={grid}>
          {visible.map((item, index) => (
            <article
              key={item._id}
              className="group overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_18px_50px_rgba(28,20,16,0.08)] transition duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[0_26px_60px_rgba(28,20,16,0.16)] motion-safe:animate-dish-in"
              style={{ animationDelay: `${Math.min(index, 8) * 70}ms` }}
            >
              <div className="relative aspect-4/3 overflow-hidden">
                <MenuPhoto
                  item={item}
                  className="absolute inset-0 h-full w-full transition duration-500 ease-out group-hover:scale-105"
                />
              </div>
              <div className="grid gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <strong>{item.name}</strong>
                    <p className={`${muted} mt-1 text-sm`}>{categoryName(item)}</p>
                  </div>
                  <MenuPrice item={item} className="font-serif text-xl" />
                </div>
                <p className={`${muted} text-sm`}>{item.description || t('preparedToOrder')}</p>
                <div className="flex flex-wrap gap-1">
                  <span className={pill(item.isAvailable === false ? 'cancelled' : 'available')}>
                    {item.isAvailable === false ? t('unavailable') : t('availableLabel')}
                  </span>
                  {item.isFeatured && <span className={pill('ready')}>{t('featured')}</span>}
                </div>
                <MenuActions item={item} onEdit={openEdit} onDelete={setPendingDelete} />
              </div>
            </article>
          ))}
        </div>
      )}
      <Dialog title={editing ? t('editMenu') : t('addMenu')} open={open} onClose={closeModal} wide>
        <form className={stack} onSubmit={onSubmit}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={t('name')}>
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
            </Field>
            <Field label={t('price')}>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(event) => setForm({ ...form, price: event.target.value })}
                required
              />
            </Field>
            <Field label={t('discountOptional')}>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.discount}
                onChange={(event) => {
                  const discount = event.target.value
                  const range = Number(discount) > 0 && !form.discountStart ? defaultDiscountRange() : null
                  setForm({
                    ...form,
                    discount,
                    discountStart: range ? range.start : Number(discount) > 0 ? form.discountStart : '',
                    discountEnd: range ? range.end : Number(discount) > 0 ? form.discountEnd : '',
                    discountUntilOnly: range ? true : Number(discount) > 0 ? form.discountUntilOnly : false,
                  })
                }}
              />
            </Field>
          </div>
          {Number(form.discount) > 0 && (
            <div className="grid gap-2">
              <p className="text-sm text-bark">{t('discountRange')}</p>
              <DateRangePicker
                start={form.discountStart}
                end={form.discountEnd}
                untilOnly={form.discountUntilOnly}
                onChange={({ start, end, untilOnly }) =>
                  setForm({ ...form, discountStart: start, discountEnd: end, discountUntilOnly: untilOnly })
                }
              />
            </div>
          )}
          {form.price !== '' && Number(form.discount) > 0 && Number(form.discount) <= 100 && (
            <p className={muted}>
              {t('salePrice')}: {money(salePrice({ price: Number(form.price), discount: Number(form.discount) }))}
              {' · '}
              <span className="line-through">{money(Number(form.price))}</span>
              {discountRangeDays(form.discountUntilOnly ? toLocalInput(new Date()) : form.discountStart, form.discountEnd) === 1
                ? ` · ${t('discountRangeDay')}`
                : discountRangeDays(form.discountUntilOnly ? toLocalInput(new Date()) : form.discountStart, form.discountEnd)
                  ? ` · ${t('discountRangeDays', { days: discountRangeDays(form.discountUntilOnly ? toLocalInput(new Date()) : form.discountStart, form.discountEnd) })}`
                  : ''}
            </p>
          )}
          {formError && <p className={alert}>{formError}</p>}
          <Field label={t('category')}>
            <select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })} required>
              <option value="">{t('choose')}</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('description')}>
            <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </Field>
          {editing && (
            <div className="flex items-center gap-3">
              <MenuPhoto item={editing} className="size-16 rounded-xl" />
              <p className={muted}>{t('currentPhotosReplace')}</p>
            </div>
          )}
          <ImageSourceField
            label={editing ? t('replacePhotos') : t('photos')}
            multiple
            images={images}
            required={!editing}
            inputKey={editing?._id ?? 'new'}
            onChange={setImages}
          />
          <button className={`${btn} w-fit`} disabled={saving}>
            <ButtonBusy busy={saving} idle={editing ? t('saveChanges') : t('addMenu')} busyLabel={t('saving')} />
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
          void dispatch(removeMenu(pendingDelete._id)).then((result) => {
            if (removeMenu.fulfilled.match(result)) setPendingDelete(null)
          })
        }}
      />
    </div>
  )
}
