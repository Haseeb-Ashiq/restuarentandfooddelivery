import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Dialog, Field } from '../components/Layout'
import { BusyOverlay, ButtonBusy, PageSpinner, Spinner } from '../components/Spinner'
import { mediaUrl } from '../lib/format'
import { staffCan } from '../lib/privileges'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { clearPeopleError, createUser, loadUsers, removeUser, saveUser } from '../store/slices/peopleSlice'
import { roleLabelKey, useI18n } from '../i18n/LanguageContext'
import type { StaffRole, StaffUser } from '../types'
import { alert, btn, btnGhost, btnSmall, empty, grid, kicker, muted, panel, pill, sheet, stack, title } from '../ui'

const roles: StaffRole[] = ['admin', 'manager', 'waiter', 'cashier', 'deliveryboy']
const VIEW_KEY = 'rf_team_view'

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

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 20h4l11-11-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </svg>
  )
}

function CheckIcon({ off }: { off?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      {off ? <path d="M8 12h8" /> : <path d="m8.5 12.2 2.3 2.3 4.7-5" />}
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

function TeamPhoto({ user, className }: { user: StaffUser; className: string }) {
  const photo = mediaUrl(user.image?.url)
  const [failed, setFailed] = useState(false)

  if (!photo || failed) {
    return (
      <div className={`grid place-items-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-2xl text-ink-soft ${className}`}>
        {user.name.slice(0, 1)}
      </div>
    )
  }

  return <img className={`object-cover object-center ${className}`} src={photo} alt={user.name} onError={() => setFailed(true)} />
}

function TeamActions({
  user,
  allowed,
  canDelete,
  onEdit,
  onDelete,
}: {
  user: StaffUser
  allowed: boolean
  canDelete: boolean
  onEdit: (user: StaffUser) => void
  onDelete: (user: StaffUser) => void
}) {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const { saving, busyId } = useAppSelector((state) => state.people)
  const pending = user.isActive === false
  const rowBusy = saving && busyId === user._id

  return (
    <div className="flex items-center gap-2">
      <Link
        to={`/staff/team/${user._id}`}
        aria-label={t('viewProfileNamed', { name: user.name })}
        title={t('viewProfileNamed', { name: user.name })}
        className="grid size-9 cursor-pointer place-items-center rounded-full border border-line bg-transparent text-ink"
      >
        <ProfileIcon />
      </Link>
      {allowed && (
        <IconButton label={t('editNamed', { name: user.name })} disabled={saving} onClick={() => onEdit(user)}>
          <PencilIcon />
        </IconButton>
      )}
      {allowed && (
        <IconButton
          label={pending ? t('activateNamed', { name: user.name }) : t('deactivateNamed', { name: user.name })}
          active={!pending}
          busy={rowBusy}
          disabled={saving}
          onClick={() => dispatch(saveUser({ id: user._id, body: { isActive: pending } }))}
        >
          <CheckIcon off={pending} />
        </IconButton>
      )}
      {allowed && canDelete && (
        <IconButton
          label={t('deleteNamed', { name: user.name })}
          danger
          busy={rowBusy}
          disabled={saving}
          onClick={() => onDelete(user)}
        >
          <TrashIcon />
        </IconButton>
      )}
    </div>
  )
}

const emptyForm = { name: '', email: '', password: '', phone: '', role: 'waiter' as StaffRole }

export function TeamPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const { users, saving, busyId, status, error } = useAppSelector((state) => state.people)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<StaffUser | null>(null)
  const [view, setView] = useState<ViewMode>(readViewMode)
  const [form, setForm] = useState(emptyForm)
  const [image, setImage] = useState<File | null>(null)
  const [pendingDelete, setPendingDelete] = useState<StaffUser | null>(null)
  const allowed = staffCan(staff, 'team', 'edit')
  const canCreate = staffCan(staff, 'team', 'create')
  const canDeleteTeam = staffCan(staff, 'team', 'delete')
  const assignable = staff?.role === 'admin' ? roles : roles.filter((role) => role !== 'admin')

  useEffect(() => {
    void dispatch(loadUsers())
  }, [dispatch])

  function changeView(next: ViewMode) {
    setView(next)
    localStorage.setItem(VIEW_KEY, next)
  }

  function closeModal() {
    setOpen(false)
    setEditing(null)
    setForm(emptyForm)
    setImage(null)
  }

  function openAdd() {
    setEditing(null)
    setForm(emptyForm)
    setImage(null)
    setOpen(true)
  }

  function openEdit(user: StaffUser) {
    setEditing(user)
    setForm({
      name: user.name,
      email: user.email,
      password: '',
      phone: user.phone ?? '',
      role: user.role,
    })
    setImage(null)
    setOpen(true)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (editing) {
      const result = await dispatch(
        saveUser({
          id: editing._id,
          body: { name: form.name, phone: form.phone, role: form.role },
          image,
        }),
      )
      if (saveUser.fulfilled.match(result)) closeModal()
      return
    }
    if (!image) return
    const result = await dispatch(createUser({ ...form, image }))
    if (createUser.fulfilled.match(result)) closeModal()
  }

  function roleOptions(user: StaffUser) {
    return assignable
      .concat(user.role === 'customer' || user.role === 'admin' ? [user.role] : [])
      .filter((role, index, list) => list.indexOf(role) === index)
  }

  function roleText(role: string) {
    return role === 'customer' ? t('roleCustomer') : t(roleLabelKey(role))
  }

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>{t('house')}</p>
          <h2 className={title}>{t('team')}</h2>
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
              {t('addTeam')}
            </button>
          )}
        </div>
      </div>
      {!allowed && <p className={alert}>{t('teamTokenNeeded')}</p>}
      {error && (
        <p className={alert}>
          {error}{' '}
          <button className={`${btnGhost} ${btnSmall}`} onClick={() => dispatch(clearPeopleError())}>
            {t('dismiss')}
          </button>
        </p>
      )}
      {status === 'loading' && users.length === 0 ? (
        <PageSpinner label={t('loadingTeam')} />
      ) : users.length === 0 ? (
        <p className={empty}>{t('noTeamYet')}</p>
      ) : view === 'list' ? (
        <div className={`${panel} overflow-x-auto`}>
          <table className={sheet}>
            <thead>
              <tr>
                <th>{t('photo')}</th>
                <th>{t('name')}</th>
                <th>{t('role')}</th>
                <th>{t('status')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user._id}>
                  <td>
                    <TeamPhoto user={user} className="size-14 rounded-xl" />
                  </td>
                  <td>
                    <strong>{user.name}</strong>
                    <div className={muted}>{user.email}</div>
                  </td>
                  <td>
                    <select
                      className="rounded-xl border border-line bg-white px-3 py-2"
                      value={user.role}
                      disabled={!allowed || saving || (staff?.role === 'manager' && user.role === 'admin')}
                      onChange={(event) =>
                        dispatch(saveUser({ id: user._id, body: { role: event.target.value as StaffRole } }))
                      }
                    >
                      {roleOptions(user).map((role) => (
                        <option key={role} value={role}>
                          {roleText(role)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span className={pill(user.isActive === false ? 'pending' : 'available')}>
                      {user.isActive === false ? t('pending') : t('active')}
                    </span>
                  </td>
                  <td>
                    <TeamActions
                      user={user}
                      allowed={allowed}
                      canDelete={canDeleteTeam && user._id !== staff?._id}
                      onEdit={openEdit}
                      onDelete={setPendingDelete}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={grid}>
          {users.map((user) => (
            <article key={user._id} className="overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_18px_50px_rgba(28,20,16,0.08)]">
              <div className="flex justify-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] px-4 pt-5 pb-4">
                <TeamPhoto user={user} className="size-32 rounded-full border border-line bg-paper" />
              </div>
              <div className="grid gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <strong>{user.name}</strong>
                    <p className={`${muted} mt-1 text-sm`}>{user.email}</p>
                    {user.phone && <p className={`${muted} text-sm`}>{user.phone}</p>}
                  </div>
                  <span className={pill(user.isActive === false ? 'pending' : 'available')}>
                    {user.isActive === false ? t('pending') : t('active')}
                  </span>
                </div>
                <select
                  className="rounded-xl border border-line bg-white px-3 py-2"
                  value={user.role}
                  disabled={!allowed || saving || (staff?.role === 'manager' && user.role === 'admin')}
                  onChange={(event) =>
                    dispatch(saveUser({ id: user._id, body: { role: event.target.value as StaffRole } }))
                  }
                >
                  {roleOptions(user).map((role) => (
                    <option key={role} value={role}>
                      {roleText(role)}
                    </option>
                  ))}
                </select>
                <TeamActions
                  user={user}
                  allowed={allowed}
                  canDelete={canDeleteTeam && user._id !== staff?._id}
                  onEdit={openEdit}
                  onDelete={setPendingDelete}
                />
              </div>
            </article>
          ))}
        </div>
      )}
      <Dialog title={editing ? t('editTeammate') : t('addTeam')} open={open} onClose={closeModal}>
        <form className={stack} onSubmit={onSubmit}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={t('name')}>
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
            </Field>
            <Field label={t('phone')}>
              <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </Field>
          </div>
          <Field label={t('email')}>
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              required
              readOnly={Boolean(editing)}
            />
          </Field>
          {!editing && (
            <Field label={t('password')}>
              <input
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                required
              />
            </Field>
          )}
          <Field label={t('role')}>
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as StaffRole })}>
              {assignable
                .concat(form.role === 'customer' || form.role === 'admin' ? [form.role] : [])
                .filter((role, index, list) => list.indexOf(role) === index)
                .map((role) => (
                  <option key={role} value={role}>
                    {roleText(role)}
                  </option>
                ))}
            </select>
          </Field>
          {editing && (
            <div className="flex items-center gap-3">
              <TeamPhoto user={editing} className="size-16 rounded-xl" />
              <p className={muted}>{t('currentPhotoReplace')}</p>
            </div>
          )}
          <Field label={editing ? t('replacePhoto') : t('photo')}>
            <input
              key={editing?._id ?? 'new'}
              type="file"
              accept="image/*"
              onChange={(event) => setImage(event.target.files?.[0] ?? null)}
              required={!editing}
            />
          </Field>
          <button className={`${btn} w-fit`} disabled={saving}>
            <ButtonBusy busy={saving} idle={editing ? t('saveChanges') : t('addTeam')} busyLabel={t('saving')} />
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
          void dispatch(removeUser(pendingDelete._id)).then((result) => {
            if (removeUser.fulfilled.match(result)) setPendingDelete(null)
          })
        }}
      />
    </div>
  )
}
