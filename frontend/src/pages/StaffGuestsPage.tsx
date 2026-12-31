import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { BusyOverlay, PageSpinner, Spinner } from '../components/Spinner'
import { mediaUrl } from '../lib/format'
import { staffCan } from '../lib/privileges'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { clearPeopleError, loadCustomers, removeCustomer } from '../store/slices/peopleSlice'
import { useI18n } from '../i18n/LanguageContext'
import type { Customer } from '../types'
import { alert, btnGhost, btnSmall, control, empty, grid, kicker, muted, panel, sheet, stack, title } from '../ui'

const VIEW_KEY = 'rf_guest_view'

type ViewMode = 'list' | 'cards'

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

function ProfileIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 19c1.2-3.2 3.5-4.8 6.5-4.8S17.3 15.8 18.5 19" />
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

function GuestPhoto({ customer, className }: { customer: Customer; className: string }) {
  const photo = mediaUrl(customer.image?.url)
  const [failed, setFailed] = useState(false)

  if (!photo || failed) {
    return (
      <div className={`grid place-items-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-2xl text-ink-soft ${className}`}>
        {customer.name.slice(0, 1)}
      </div>
    )
  }

  return <img className={`object-cover object-center ${className}`} src={photo} alt={customer.name} onError={() => setFailed(true)} />
}

function GuestName({ customer }: { customer: Customer }) {
  const staff = useAppSelector((state) => state.auth.staff)
  if (!staffCan(staff, 'guestProfiles')) return <strong>{customer.name}</strong>
  return (
    <Link to={`/staff/customers/${customer._id}`}>
      <strong>{customer.name}</strong>
    </Link>
  )
}

function GuestActions({ customer, onDelete }: { customer: Customer; onDelete: (customer: Customer) => void }) {
  const { t } = useI18n()
  const staff = useAppSelector((state) => state.auth.staff)
  const { saving, busyId } = useAppSelector((state) => state.people)
  const rowBusy = saving && busyId === customer._id
  const canOpenProfile = staffCan(staff, 'guestProfiles')
  const canDelete = staffCan(staff, 'guests', 'delete')

  return (
    <div className="flex items-center gap-2">
      {canOpenProfile && (
        <Link
          to={`/staff/customers/${customer._id}`}
          aria-label={t('viewProfileNamed', { name: customer.name })}
          title={t('viewProfileNamed', { name: customer.name })}
          className="grid size-9 cursor-pointer place-items-center rounded-full border border-line bg-transparent text-ink"
        >
          <ProfileIcon />
        </Link>
      )}
      {canDelete && (
      <IconButton
        label={t('deleteNamed', { name: customer.name })}
        danger
        busy={rowBusy}
        disabled={saving}
        onClick={() => onDelete(customer)}
      >
        <TrashIcon />
      </IconButton>
      )}
    </div>
  )
}

export function StaffGuestsPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const { customers, status, saving, error } = useAppSelector((state) => state.people)
  const [view, setView] = useState<ViewMode>(readViewMode)
  const [query, setQuery] = useState('')
  const [pendingDelete, setPendingDelete] = useState<Customer | null>(null)

  useEffect(() => {
    void dispatch(loadCustomers())
  }, [dispatch])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return customers
    return customers.filter((customer) =>
      `${customer.name} ${customer.email ?? ''} ${customer.phone ?? ''}`.toLowerCase().includes(needle),
    )
  }, [customers, query])

  function changeView(next: ViewMode) {
    setView(next)
    localStorage.setItem(VIEW_KEY, next)
  }

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>{t('book')}</p>
          <h2 className={title}>{t('guests')}</h2>
        </div>
        <div className="flex items-center gap-2">
          <IconButton label={t('listView')} active={view === 'list'} onClick={() => changeView('list')}>
            <ListIcon />
          </IconButton>
          <IconButton label={t('cardView')} active={view === 'cards'} onClick={() => changeView('cards')}>
            <CardsIcon />
          </IconButton>
        </div>
      </div>
      <input
        className={`${control} max-w-80`}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t('searchGuests')}
        aria-label={t('searchGuests')}
      />
      {error && (
        <p className={alert}>
          {error}{' '}
          <button className={`${btnGhost} ${btnSmall}`} onClick={() => dispatch(clearPeopleError())}>
            {t('dismiss')}
          </button>
        </p>
      )}
      {status === 'loading' && customers.length === 0 ? (
        <PageSpinner label={t('loadingGuests')} />
      ) : visible.length === 0 ? (
        <p className={empty}>{customers.length === 0 ? t('noGuestsYet') : t('nothingMatches')}</p>
      ) : view === 'list' ? (
        <div className={`${panel} overflow-x-auto`}>
          <table className={sheet}>
            <thead>
              <tr>
                <th>{t('photo')}</th>
                <th>{t('name')}</th>
                <th>{t('phone')}</th>
                <th>{t('points')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((customer) => (
                <tr key={customer._id}>
                  <td>
                    <GuestPhoto customer={customer} className="size-14 rounded-xl" />
                  </td>
                  <td>
                    <GuestName customer={customer} />
                    <div className={muted}>{customer.email}</div>
                  </td>
                  <td>{customer.phone || '—'}</td>
                  <td>{customer.loyaltyPoints ?? 0}</td>
                  <td>
                    <GuestActions customer={customer} onDelete={setPendingDelete} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={grid}>
          {visible.map((customer) => (
            <article key={customer._id} className="overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_18px_50px_rgba(28,20,16,0.08)]">
              <div className="flex justify-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] px-4 pt-5 pb-4">
                <GuestPhoto customer={customer} className="size-32 rounded-full border border-line bg-paper" />
              </div>
              <div className="grid gap-3 p-4">
                <div>
                  <GuestName customer={customer} />
                  <p className={`${muted} mt-1 text-sm`}>{customer.email}</p>
                  {customer.phone && <p className={`${muted} text-sm`}>{customer.phone}</p>}
                </div>
                <p className="text-sm">
                  <span className={muted}>{t('loyaltyPoints')}</span>
                  <b className="ms-2 font-serif text-2xl font-medium">{customer.loyaltyPoints ?? 0}</b>
                </p>
                {customer.notes && <p className={`${muted} text-sm`}>{customer.notes}</p>}
                <GuestActions customer={customer} onDelete={setPendingDelete} />
              </div>
            </article>
          ))}
        </div>
      )}
      <BusyOverlay show={saving} label={t('deletingGuest')} />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={t('confirmDelete')}
        message={t('confirmDeleteNamed', { name: pendingDelete?.name ?? '' })}
        busy={saving}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return
          void dispatch(removeCustomer(pendingDelete._id)).then((result) => {
            if (removeCustomer.fulfilled.match(result)) setPendingDelete(null)
          })
        }}
      />
    </div>
  )
}
