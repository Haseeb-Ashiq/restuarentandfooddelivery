import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { saveSettings } from '../api/restaurant'
import { savePrivileges } from '../api/auth'
import { errorMessage } from '../api/client'
import { ImageSourceField } from '../components/MediaPicker'
import { BusyOverlay, ButtonBusy, PageSpinner } from '../components/Spinner'
import { houseCurrencies, isHouseCurrency, mediaUrl } from '../lib/format'
import { splitPicked, type PickedImage } from '../lib/mediaLibrary'
import {
  defaultPrivileges,
  privilegeActions,
  privilegeModules,
  privilegesFor,
  staffCan,
  type PrivilegeAction,
  type UserPrivileges,
} from '../lib/privileges'
import { DAY_KEYS, WEEK_ORDER, hoursAreValid, normalizeHours } from '../lib/hours'
import { isThemeColor } from '../lib/theme'
import { uploadToLibrary } from '../lib/useMediaLibrary'
import { roleLabelKey, useI18n } from '../i18n/LanguageContext'
import { useSettings } from '../settings/SettingsContext'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { loadUsers } from '../store/slices/peopleSlice'
import { setStaff } from '../store/slices/authSlice'
import type { HouseCurrency, HouseSettings, StaffUser } from '../types'
import type { StaffArea } from '../lib/roles'
import { alert, btn, btnGhost, btnSmall, chip, control, empty, kicker, muted, ok, panel, stack, title } from '../ui'

const THEME_PRESETS = [
  { id: 'ember', color: '#c4512c', label: 'emberTheme' as const },
  { id: 'olive', color: '#3e5344', label: 'oliveTheme' as const },
  { id: 'ink', color: '#1c1410', label: 'inkTheme' as const },
  { id: 'gold', color: '#9a6b2f', label: 'goldTheme' as const },
]

const CURRENCY_LABELS: Record<HouseCurrency, 'usdCurrency' | 'pkrCurrency' | 'sarCurrency'> = {
  USD: 'usdCurrency',
  PKR: 'pkrCurrency',
  SAR: 'sarCurrency',
}

function moduleLabel(module: StaffArea, t: ReturnType<typeof useI18n>['t']) {
  if (module === 'dashboard') return t('dashboard')
  if (module === 'ticket') return t('newTicket')
  if (module === 'categories') return t('categories')
  if (module === 'menu') return t('menu')
  if (module === 'media') return t('media')
  if (module === 'designs') return t('designs')
  if (module === 'tables') return t('tables')
  if (module === 'orders') return t('orders')
  if (module === 'guests') return t('guests')
  if (module === 'team') return t('team')
  if (module === 'messages') return t('message')
  if (module === 'reports') return t('reports')
  return t('settings')
}

function actionLabel(action: PrivilegeAction, t: ReturnType<typeof useI18n>['t']) {
  if (action === 'view') return t('view')
  if (action === 'create') return t('create')
  if (action === 'edit') return t('edit')
  return t('delete')
}

export function SettingsPage() {
  const { t } = useI18n()
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const users = useAppSelector((state) => state.people.users)
  const { settings, setSettings } = useSettings()
  const allowed = staffCan(staff, 'settings')
  const canEdit = staffCan(staff, 'settings', 'edit')
  const [form, setForm] = useState<HouseSettings>(settings)
  const [logo, setLogo] = useState<PickedImage[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [selectedUser, setSelectedUser] = useState('')
  const [privileges, setPrivileges] = useState<UserPrivileges>(defaultPrivileges())
  const [privilegeNote, setPrivilegeNote] = useState(false)
  const [privilegeSaving, setPrivilegeSaving] = useState(false)
  const privilegeTableRef = useRef<HTMLDivElement>(null)

  const staffUsers = useMemo(
    () => users.filter((user) => user.role !== 'customer'),
    [users, staff?._id],
  )
  const currentUser = staffUsers.find((user) => user._id === selectedUser) || staffUsers[0]

  useEffect(() => {
    setForm(settings)
    setLogo(
      settings.logoUrl
        ? [{ key: settings.logoUrl, name: settings.name, preview: mediaUrl(settings.logoUrl) || settings.logoUrl, url: settings.logoUrl }]
        : [],
    )
  }, [settings])

  useEffect(() => {
    if (allowed) void dispatch(loadUsers())
  }, [allowed, dispatch])

  useEffect(() => {
    if (!currentUser) return
    setSelectedUser(currentUser._id)
    setPrivileges(privilegesFor(currentUser))
    setPrivilegeNote(false)
    privilegeTableRef.current?.scrollTo({ left: 0 })
  }, [currentUser?._id, currentUser?.role])

  if (!allowed) {
    return <p className={alert}>{t('privilegeDenied')}</p>
  }

  async function onSave(event: FormEvent) {
    event.preventDefault()
    if (!canEdit) {
      setError(t('privilegeDenied'))
      return
    }
    const name = form.name.trim()
    if (!name) {
      setError(t('enterRestaurantName'))
      return
    }
    const gst = Number(form.gst)
    if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
      setError(t('gstRange'))
      return
    }
    if (!isThemeColor(form.themeColor)) {
      setError(t('chooseThemeColor'))
      return
    }
    if (!isHouseCurrency(form.currency)) {
      setError(t('chooseCurrency'))
      return
    }
    const hours = normalizeHours(form.hours)
    if (!hoursAreValid(hours)) {
      setError(t('invalidHours'))
      return
    }
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      const picked = splitPicked(logo)
      let logoUrl = picked.mediaUrls[0] || ''
      if (picked.files[0]) {
        const uploaded = await uploadToLibrary(picked.files)
        logoUrl = uploaded[0]?.url || logoUrl
      }
      if (logo.length === 0) logoUrl = ''
      const next = await saveSettings({
        name,
        logoUrl,
        gst,
        address: form.address.trim(),
        themeColor: form.themeColor.toLowerCase(),
        currency: form.currency,
        hours,
      })
      setSettings(next)
      setSaved(true)
    } catch (caught) {
      setError(errorMessage(caught) || t('couldNotSaveSettings'))
    } finally {
      setSaving(false)
    }
  }

  function togglePrivilege(module: StaffArea, action: PrivilegeAction) {
    if (!canEdit || currentUser?.role === 'admin') return
    setPrivileges((current) => {
      const next = {
        ...(current[module] || { view: false, create: false, edit: false, delete: false }),
        [action]: !current[module]?.[action],
      }
      if (next.create || next.edit || next.delete) next.view = true
      if (action === 'view' && !next.view) {
        next.create = false
        next.edit = false
        next.delete = false
      }
      return { ...current, [module]: next }
    })
    setPrivilegeNote(false)
  }

  async function onSavePrivileges() {
    if (!currentUser || !canEdit || currentUser.role === 'admin') return
    setPrivilegeSaving(true)
    setError(null)
    try {
      const updated = await savePrivileges(currentUser._id, privileges)
      setPrivileges(privilegesFor(updated))
      if (updated._id === staff?._id) dispatch(setStaff({ ...updated, token: staff.token }))
      setPrivilegeNote(true)
      void dispatch(loadUsers())
    } catch (caught) {
      setError(errorMessage(caught) || t('couldNotSavePrivileges'))
    } finally {
      setPrivilegeSaving(false)
    }
  }

  function pickUser(user: StaffUser) {
    setSelectedUser(user._id)
    setPrivileges(privilegesFor(user))
    setPrivilegeNote(false)
  }

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>{t('house')}</p>
        <h2 className={title}>{t('settings')}</h2>
        <p className={muted}>{t('settingsLead')}</p>
      </div>
      {error && <p className={alert}>{error}</p>}
      {saved && <p className={ok}>{t('settingsSaved')}</p>}
      <form className={`${panel} grid gap-4`} onSubmit={(event) => void onSave(event)}>
        {!canEdit && <p className={alert}>{t('privilegeDenied')}</p>}
        <label className="grid gap-1 text-sm">
          <span className={muted}>{t('restaurantName')}</span>
          <input
            className={control}
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            required
          />
        </label>
        <ImageSourceField label={t('logo')} images={logo} onChange={setLogo} />
        {logo.length > 0 && (
          <button type="button" className={`${btnGhost} ${btnSmall} justify-self-start`} onClick={() => setLogo([])}>
            {t('removeLogo')}
          </button>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">
            <span className={muted}>{t('gst')}</span>
            <input
              className={control}
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={form.gst}
              onChange={(event) => setForm((current) => ({ ...current, gst: Number(event.target.value) }))}
            />
            <span className={`${muted} text-xs`}>{t('gstHint')}</span>
          </label>
          <label className="grid gap-1 text-sm">
            <span className={muted}>{t('address')}</span>
            <input
              className={control}
              value={form.address}
              onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
            />
          </label>
        </div>
        <div className="grid gap-2">
          <span className={`${muted} text-sm`}>{t('currency')}</span>
          <p className={`${muted} text-xs`}>{t('currencyLead')}</p>
          <div className="flex flex-wrap gap-2">
            {houseCurrencies.map((currency) => (
              <button
                key={currency}
                type="button"
                className={chip(form.currency === currency)}
                onClick={() => setForm((current) => ({ ...current, currency }))}
              >
                {currency} · {t(CURRENCY_LABELS[currency])}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3">
          <div>
            <span className={`${muted} text-sm`}>{t('timetable')}</span>
            <p className={`${muted} text-xs`}>{t('timetableLead')}</p>
          </div>
          <div className="grid gap-2">
            {WEEK_ORDER.map((day) => {
              const entry = normalizeHours(form.hours)[day]
              return (
                <div key={day} className="grid items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 sm:grid-cols-[7.5rem_auto_1fr_1fr]">
                  <span className="text-sm font-medium">{t(DAY_KEYS[day])}</span>
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 accent-ember"
                      checked={entry.closed}
                      disabled={!canEdit}
                      onChange={(event) => setForm((current) => ({
                        ...current,
                        hours: normalizeHours(current.hours).map((row) => (
                          row.day === day ? { ...row, closed: event.target.checked } : row
                        )),
                      }))}
                    />
                    {t('closedDay')}
                  </label>
                  <label className="grid gap-1 text-sm">
                    <span className={`${muted} text-xs`}>{t('opensAt')}</span>
                    <input
                      className={control}
                      type="time"
                      value={entry.open}
                      disabled={!canEdit || entry.closed}
                      onChange={(event) => setForm((current) => ({
                        ...current,
                        hours: normalizeHours(current.hours).map((row) => (
                          row.day === day ? { ...row, open: event.target.value } : row
                        )),
                      }))}
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    <span className={`${muted} text-xs`}>{t('closesAt')}</span>
                    <input
                      className={control}
                      type="time"
                      value={entry.close}
                      disabled={!canEdit || entry.closed}
                      onChange={(event) => setForm((current) => ({
                        ...current,
                        hours: normalizeHours(current.hours).map((row) => (
                          row.day === day ? { ...row, close: event.target.value } : row
                        )),
                      }))}
                    />
                  </label>
                </div>
              )
            })}
          </div>
          {canEdit && (
            <button
              type="button"
              className={`${btnGhost} ${btnSmall} justify-self-start`}
              onClick={() => setForm((current) => {
                const hours = normalizeHours(current.hours)
                const monday = hours[1]
                return {
                  ...current,
                  hours: hours.map((row) => ({ ...row, closed: monday.closed, open: monday.open, close: monday.close })),
                }
              })}
            >
              {t('copyMondayHours')}
            </button>
          )}
        </div>
        <div className="grid gap-2">
          <span className={`${muted} text-sm`}>{t('themeColor')}</span>
          <p className={`${muted} text-xs`}>{t('themeColorLead')}</p>
          <div className="flex flex-wrap gap-2">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`${chip(form.themeColor.toLowerCase() === preset.color)} inline-flex items-center gap-2`}
                onClick={() => setForm((current) => ({ ...current, themeColor: preset.color }))}
              >
                <span className="size-3 rounded-full" style={{ background: preset.color }} />
                {t(preset.label)}
              </button>
            ))}
          </div>
          <label className="flex flex-wrap items-center gap-3 text-sm">
            <span className={muted}>{t('customColor')}</span>
            <input
              type="color"
              className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-white p-1"
              value={isThemeColor(form.themeColor) ? form.themeColor : '#c4512c'}
              onChange={(event) => setForm((current) => ({ ...current, themeColor: event.target.value }))}
            />
            <input
              className={`${control} max-w-36`}
              value={form.themeColor}
              onChange={(event) => setForm((current) => ({ ...current, themeColor: event.target.value }))}
            />
          </label>
        </div>
        {canEdit && (
        <button className={`${btn} justify-self-start`} disabled={saving}>
          <ButtonBusy busy={saving} idle={t('saveSettings')} busyLabel={t('saving')} />
        </button>
        )}
      </form>

      <section className={`${panel} grid gap-4`}>
        <div>
          <h3 className="font-serif text-2xl font-medium">{t('privileges')}</h3>
          <p className={muted}>{t('privilegesLead')}</p>
          <p className={`${muted} text-sm`}>{t('privilegesLiveNote')}</p>
          {currentUser?.role === 'admin' && <p className={`${muted} text-sm`}>{t('adminFullAccess')}</p>}
        </div>
        {users.length === 0 ? (
          <PageSpinner label={t('loading')} />
        ) : staffUsers.length === 0 ? (
          <p className={empty}>{t('noStaffForPrivileges')}</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {staffUsers.map((user) => (
                <button
                  key={user._id}
                  type="button"
                  className={chip(currentUser?._id === user._id)}
                  onClick={() => pickUser(user)}
                >
                  {user.name} · {t(roleLabelKey(user.role))}
                </button>
              ))}
            </div>
            {currentUser && (
              <div ref={privilegeTableRef} className="overflow-x-auto">
                <table className="w-full min-w-[36rem] border-collapse text-start text-sm">
                  <thead>
                    <tr>
                      <th className="sticky start-0 z-10 border-b border-line bg-paper px-2 py-2 text-xs font-medium uppercase tracking-[0.08em] text-bark">{t('module')}</th>
                      {privilegeActions.map((action) => (
                        <th key={action} className="border-b border-line px-2 py-2 text-center text-xs font-medium uppercase tracking-[0.08em] text-bark">
                          {actionLabel(action, t)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {privilegeModules.map((module) => (
                      <tr key={module}>
                        <td className="sticky start-0 z-10 border-b border-line bg-paper px-2 py-2">{moduleLabel(module, t)}</td>
                        {privilegeActions.map((action) => (
                          <td key={action} className="border-b border-line px-2 py-2 text-center">
                            <input
                              type="checkbox"
                              className="size-4 accent-ember"
                              checked={Boolean(privileges[module]?.[action])}
                              disabled={!canEdit || currentUser?.role === 'admin'}
                              onChange={() => togglePrivilege(module, action)}
                              aria-label={`${moduleLabel(module, t)} ${actionLabel(action, t)}`}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {privilegeNote && <p className={ok}>{t('privilegesSaved')}</p>}
            {canEdit && currentUser?.role !== 'admin' && (
            <button type="button" className={`${btn} justify-self-start`} onClick={() => void onSavePrivileges()} disabled={!currentUser || privilegeSaving}>
              {privilegeSaving ? t('saving') : t('savePrivileges')}
            </button>
            )}
          </>
        )}
      </section>
      <BusyOverlay show={saving} label={t('saving')} />
    </div>
  )
}
