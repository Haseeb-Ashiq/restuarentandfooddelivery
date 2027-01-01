import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { staffCan } from '../lib/privileges'
import { fetchUser } from '../api/auth'
import { isStaffSessionActive } from '../lib/session'
import type { StaffArea } from '../lib/roles'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { mediaUrl } from '../lib/format'
import { unreadGuestNotes } from '../lib/guestNotes'
import { guestPaths } from '../lib/guestPaths'
import { logoutCustomer, logoutStaff, setStaff } from '../store/slices/authSlice'
import { Logo } from './Logo'
import { LanguageSwitcher } from './LanguageSwitcher'
import { roleLabelKey, useI18n } from '../i18n/LanguageContext'
import { useSettings } from '../settings/SettingsContext'
import { alert, btnGhost, btnSmall, title } from '../ui'

const SIDEBAR_KEY = 'rf_staff_sidebar'

const header = 'sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 bg-ink/95 px-[4vw] py-3.5 text-[#f6efe4] backdrop-blur'
const brand = 'flex items-center gap-3'
const nav = 'flex flex-wrap items-center justify-end gap-3 text-sm sm:gap-4 sm:text-base'
const navLink = 'opacity-85 hover:opacity-100'
const ghostOnDark = `${btnGhost} ${btnSmall} border-[#f6efe4]/40 text-[#f6efe4]`

export function SiteLayout() {
  const cartCount = useAppSelector((state) =>
    state.cart.items.reduce((sum, item) => sum + item.quantity, 0),
  )
  const customer = useAppSelector((state) => state.auth.customer)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const signedIn = Boolean(customer?.token)
  const paths = guestPaths(signedIn)
  const { t } = useI18n()
  const { settings } = useSettings()

  return (
    <>
      <header className={`${header} print:hidden`}>
        <NavLink to="/" className={brand} aria-label={t('home')}>
          <Logo light compact />
        </NavLink>
        <nav className={nav}>
          <NavLink to="/menu" className={navLink}>{t('menu')}</NavLink>
          {signedIn && <NavLink to="/guest" className={navLink}>{t('dashboard')}</NavLink>}
          <NavLink to={paths.orders} className={navLink}>{t('orders')}</NavLink>
          <NavLink to={paths.cart} className={`relative ${navLink}`}>
            {t('cart')}
            {cartCount > 0 && (
              <span className="absolute -top-2 -end-3 grid h-4 min-w-4 place-items-center rounded-full bg-ember px-1 text-[0.72rem] text-white">
                {cartCount}
              </span>
            )}
          </NavLink>
          {signedIn && customer ? (
            <>
              <NavLink to={paths.profile} className={navLink}>{customer.name}</NavLink>
              <button
                className={ghostOnDark}
                onClick={() => {
                  dispatch(logoutCustomer())
                  navigate('/')
                }}
              >
                {t('signOut')}
              </button>
            </>
          ) : (
            <NavLink to="/login" className={navLink}>{t('signIn')}</NavLink>
          )}
          <NavLink to="/staff" className={navLink}>{t('staff')}</NavLink>
          <LanguageSwitcher light />
        </nav>
      </header>
      <Outlet />
      <footer className="flex justify-between gap-4 border-t border-line px-[4vw] py-8 text-bark print:hidden">
        <span className="inline-flex items-center gap-3">
          <Logo size="sm" />
          <span>{t('supperFromFive')}</span>
        </span>
        <span>{settings.address || t('lanternStreet')}</span>
      </footer>
    </>
  )
}

function readSidebarCollapsed() {
  return localStorage.getItem(SIDEBAR_KEY) === 'collapsed'
}

function MenuToggleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M5 7h14M5 12h14M5 17h14" />
    </svg>
  )
}

function StaffNavIcon({ area }: { area: StaffArea | 'hours' }) {
  const common = { viewBox: '0 0 24 24', className: 'size-5 shrink-0', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true as const }
  if (area === 'dashboard') {
    return (
      <svg {...common}>
        <path d="M4 10.5 12 4l8 6.5V20H4v-9.5Z" />
        <path d="M10 20v-6h4v6" />
      </svg>
    )
  }
  if (area === 'ticket') {
    return (
      <svg {...common}>
        <path d="M7 4h10v16H7z" />
        <path d="M9 8h6M9 12h6M9 16h4" />
      </svg>
    )
  }
  if (area === 'categories') {
    return (
      <svg {...common}>
        <rect x="4" y="4" width="7" height="7" rx="1.2" />
        <rect x="13" y="4" width="7" height="7" rx="1.2" />
        <rect x="4" y="13" width="7" height="7" rx="1.2" />
        <rect x="13" y="13" width="7" height="7" rx="1.2" />
      </svg>
    )
  }
  if (area === 'menu') {
    return (
      <svg {...common}>
        <path d="M5 5h14v14H5z" />
        <path d="M8 9h8M8 12h8M8 15h5" />
      </svg>
    )
  }
  if (area === 'media') {
    return (
      <svg {...common}>
        <rect x="4" y="6" width="16" height="13" rx="1.6" />
        <circle cx="9" cy="10.5" r="1.4" />
        <path d="m7 16 3.2-3.4 2.3 2.2 2.4-3.1L17 16" />
      </svg>
    )
  }
  if (area === 'tables') {
    return (
      <svg {...common}>
        <rect x="4" y="7" width="16" height="4" rx="1" />
        <path d="M7 11v7M17 11v7" />
      </svg>
    )
  }
  if (area === 'orders') {
    return (
      <svg {...common}>
        <path d="M7 4h10l1 4H6l1-4Z" />
        <path d="M6 8h12v12H6z" />
      </svg>
    )
  }
  if (area === 'guests') {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="3" />
        <path d="M5.5 19c1.2-3.2 3.5-4.8 6.5-4.8S17.3 15.8 18.5 19" />
      </svg>
    )
  }
  if (area === 'team') {
    return (
      <svg {...common}>
        <circle cx="9" cy="8" r="2.6" />
        <circle cx="16" cy="9" r="2.2" />
        <path d="M4.5 19c.9-2.8 2.8-4.2 5.5-4.2 2.6 0 4.5 1.4 5.4 4.2" />
        <path d="M14.2 14.8c1.8.2 3.2 1.3 4.1 3.4" />
      </svg>
    )
  }
  if (area === 'messages') {
    return (
      <svg {...common}>
        <path d="M5 6h14v10H8l-3 3V6Z" />
      </svg>
    )
  }
  if (area === 'hours') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4.2L15 15" />
      </svg>
    )
  }
  if (area === 'settings') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 4.5v1.6M12 17.9v1.6M4.5 12h1.6M17.9 12h1.6M6.4 6.4l1.1 1.1M16.5 16.5l1.1 1.1M17.6 6.4l-1.1 1.1M7.5 16.5l-1.1 1.1" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M5 19V9M10 19V5M15 19v-7M20 19V8" />
    </svg>
  )
}

export function StaffLayout() {
  const staff = useAppSelector((state) => state.auth.staff)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  const { t } = useI18n()
  const links: [string, string, StaffArea][] = [
    ['/staff', t('dashboard'), 'dashboard'],
    ['/staff/ticket', t('newTicket'), 'ticket'],
    ['/staff/categories', t('categories'), 'categories'],
    ['/staff/menu', t('menu'), 'menu'],
    ['/staff/media', t('media'), 'media'],
    ['/staff/designs', t('designs'), 'designs'],
    ['/staff/tables', t('tables'), 'tables'],
    ['/staff/orders', t('orders'), 'orders'],
    ['/staff/customers', t('guests'), 'guests'],
    ['/staff/team', t('team'), 'team'],
    ['/staff/messages', t('message'), 'messages'],
    ['/staff/reports', t('reports'), 'reports'],
  ]
  const visible = links.filter(([, , area]) => staffCan(staff, area))
  const showSettings = staffCan(staff, 'settings')
  const labelsVisible = desktop ? !collapsed : true
  const sidebarOpen = desktop ? !collapsed : mobileOpen

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!staff?._id || !staff.token) return
    let cancelled = false
    const refresh = () => {
      void fetchUser(staff._id)
        .then((user) => {
          if (!cancelled) dispatch(setStaff({ ...user, token: staff.token }))
        })
        .catch(() => undefined)
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      cancelled = true
      window.removeEventListener('focus', refresh)
    }
  }, [dispatch, staff?._id, staff?.token])

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const sync = () => setDesktop(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  function toggleSidebar() {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      setCollapsed((current) => {
        const next = !current
        localStorage.setItem(SIDEBAR_KEY, next ? 'collapsed' : 'open')
        return next
      })
      return
    }
    setMobileOpen((current) => !current)
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className={`${header} shrink-0 print:hidden`}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full border border-[#f6efe4]/40 text-[#f6efe4]"
            aria-label={desktop ? (collapsed ? t('expandSidebar') : t('collapseSidebar')) : mobileOpen ? t('closeSidebar') : t('openSidebar')}
            aria-expanded={sidebarOpen}
            onClick={toggleSidebar}
          >
            <MenuToggleIcon />
          </button>
          <NavLink to="/" className={brand} aria-label={t('home')}>
            <Logo light compact />
          </NavLink>
        </div>
        <div className={nav}>
          <span className="hidden text-[#f6efe4]/80 sm:inline">{staff?.name} · {t(roleLabelKey(staff?.role))}</span>
          <LanguageSwitcher light />
          <button
            className={ghostOnDark}
            onClick={() => {
              dispatch(logoutStaff())
              navigate('/staff/login')
            }}
          >
            {t('signOut')}
          </button>
        </div>
      </header>
      <div className="relative flex min-h-0 flex-1">
        {mobileOpen && (
          <button
            type="button"
            className="absolute inset-0 z-10 bg-ink/45 lg:hidden"
            aria-label={t('closeSidebar')}
            onClick={() => setMobileOpen(false)}
          />
        )}
        <aside
          className={`absolute inset-y-0 start-0 z-20 flex flex-col gap-1 overflow-hidden bg-[#241c18] p-3 text-[#f4ece3] transition-[width,transform] print:hidden lg:static lg:translate-x-0 rtl:lg:translate-x-0 ${
            mobileOpen ? 'translate-x-0' : 'max-lg:-translate-x-full max-lg:rtl:translate-x-full'
          } ${collapsed ? 'w-[220px] lg:w-[76px]' : 'w-[220px]'}`}
        >
          <div className={`mb-2 flex items-center px-2 py-2 ${labelsVisible ? '' : 'justify-center px-0'}`}>
            <Logo light markOnly={!labelsVisible} size="sm" />
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-auto">
            {visible.map(([to, label, area]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/staff'}
                title={label}
                aria-label={label}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2 ${
                    labelsVisible ? '' : 'justify-center px-0'
                  } ${isActive ? 'bg-white/10 opacity-100' : 'opacity-80 hover:bg-white/10 hover:opacity-100'}`
                }
              >
                <StaffNavIcon area={area} />
                {labelsVisible && <span>{label}</span>}
              </NavLink>
            ))}
          </div>
          <div className="mt-auto grid gap-1">
            <NavLink
              to="/staff/hours"
              title={t('timetable')}
              aria-label={t('timetable')}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2 ${
                  labelsVisible ? '' : 'justify-center px-0'
                } ${isActive ? 'bg-white/10 opacity-100' : 'opacity-80 hover:bg-white/10 hover:opacity-100'}`
              }
            >
              <StaffNavIcon area="hours" />
              {labelsVisible && <span>{t('timetable')}</span>}
            </NavLink>
            {showSettings && (
              <NavLink
                to="/staff/settings"
                title={t('settings')}
                aria-label={t('settings')}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2 ${
                    labelsVisible ? '' : 'justify-center px-0'
                  } ${isActive ? 'bg-white/10 opacity-100' : 'opacity-80 hover:bg-white/10 hover:opacity-100'}`
                }
              >
                <StaffNavIcon area="settings" />
                {labelsVisible && <span>{t('settings')}</span>}
              </NavLink>
            )}
          </div>
        </aside>
        <main className="min-h-0 min-w-0 flex-1 overflow-auto px-6 py-6 pb-12">
          {staff?.isActive === false && (
            <p className={`${alert} mb-4`}>
              {t('inactiveAccount')}
            </p>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}

const GUEST_SIDEBAR_KEY = 'rf_guest_sidebar'

type GuestArea = 'dashboard' | 'orders' | 'carts' | 'profile' | 'message' | 'notification' | 'hours'

function GuestNavIcon({ area }: { area: GuestArea }) {
  const common = { viewBox: '0 0 24 24', className: 'size-5 shrink-0', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true as const }
  if (area === 'dashboard') {
    return (
      <svg {...common}>
        <path d="M4 10.5 12 4l8 6.5V20H4v-9.5Z" />
        <path d="M10 20v-6h4v6" />
      </svg>
    )
  }
  if (area === 'orders') {
    return (
      <svg {...common}>
        <path d="M7 4h10l1 4H6l1-4Z" />
        <path d="M6 8h12v12H6z" />
      </svg>
    )
  }
  if (area === 'carts') {
    return (
      <svg {...common}>
        <path d="M5 6h15l-1.4 8.2a2 2 0 0 1-2 1.6H9.2a2 2 0 0 1-2-1.6L5.5 6" />
        <path d="M5 6 4 3H2" />
        <circle cx="9.5" cy="19.5" r="1.2" />
        <circle cx="16.5" cy="19.5" r="1.2" />
      </svg>
    )
  }
  if (area === 'profile') {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="3" />
        <path d="M5.5 19c1.2-3.2 3.5-4.8 6.5-4.8S17.3 15.8 18.5 19" />
      </svg>
    )
  }
  if (area === 'message') {
    return (
      <svg {...common}>
        <path d="M5 6h14v10H8l-3 3V6Z" />
      </svg>
    )
  }
  if (area === 'hours') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4.2L15 15" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z" />
      <path d="M10 18.5a2 2 0 0 0 4 0" />
    </svg>
  )
}

function GuestAvatar({ name, url }: { name: string; url?: string }) {
  const photo = mediaUrl(url)
  if (!photo) {
    return (
      <span className="grid size-8 place-items-center rounded-full bg-[#efe2d0] font-serif text-sm text-ink">
        {name.slice(0, 1)}
      </span>
    )
  }
  return <img className="size-8 rounded-full object-cover" src={photo} alt="" />
}

export function GuestLayout() {
  const customer = useAppSelector((state) => state.auth.customer)
  const cartCount = useAppSelector((state) =>
    state.cart.items.reduce((sum, item) => sum + item.quantity, 0),
  )
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(GUEST_SIDEBAR_KEY) === 'collapsed')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  const [unread, setUnread] = useState(() => (customer?._id ? unreadGuestNotes(customer._id) : 0))
  const { t } = useI18n()
  const links: [string, string, GuestArea][] = [
    ['/guest', t('dashboard'), 'dashboard'],
    ['/guest/orders', t('orders'), 'orders'],
    ['/guest/cart', t('carts'), 'carts'],
    ['/guest/profile', t('profile'), 'profile'],
    ['/guest/messages', t('message'), 'message'],
    ['/guest/notifications', t('notification'), 'notification'],
    ['/guest/hours', t('timetable'), 'hours'],
  ]
  const labelsVisible = desktop ? !collapsed : true
  const sidebarOpen = desktop ? !collapsed : mobileOpen

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const sync = () => setDesktop(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    const sync = () => setUnread(customer?._id ? unreadGuestNotes(customer._id) : 0)
    sync()
    window.addEventListener('rf-guest-notes', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('rf-guest-notes', sync)
      window.removeEventListener('storage', sync)
    }
  }, [customer?._id])

  function toggleSidebar() {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      setCollapsed((current) => {
        const next = !current
        localStorage.setItem(GUEST_SIDEBAR_KEY, next ? 'collapsed' : 'open')
        return next
      })
      return
    }
    setMobileOpen((current) => !current)
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className={`${header} shrink-0 print:hidden`}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full border border-[#f6efe4]/40 text-[#f6efe4]"
            aria-label={desktop ? (collapsed ? t('expandSidebar') : t('collapseSidebar')) : mobileOpen ? t('closeSidebar') : t('openSidebar')}
            aria-expanded={sidebarOpen}
            onClick={toggleSidebar}
          >
            <MenuToggleIcon />
          </button>
          <NavLink to="/" className={brand} aria-label={t('home')}>
            <Logo light compact />
          </NavLink>
        </div>
        <div className={nav}>
          <NavLink to="/menu" className={navLink}>{t('menu')}</NavLink>
          {customer && (
            <span className="hidden items-center gap-2 text-[#f6efe4]/80 sm:flex">
              <GuestAvatar name={customer.name} url={customer.image?.url} />
              {customer.name}
            </span>
          )}
          <LanguageSwitcher light />
          <button
            className={ghostOnDark}
            onClick={() => {
              dispatch(logoutCustomer())
              navigate('/')
            }}
          >
            {t('signOut')}
          </button>
        </div>
      </header>
      <div className="relative flex min-h-0 flex-1">
        {mobileOpen && (
          <button
            type="button"
            className="absolute inset-0 z-10 bg-ink/45 lg:hidden"
            aria-label={t('closeSidebar')}
            onClick={() => setMobileOpen(false)}
          />
        )}
        <aside
          className={`absolute inset-y-0 start-0 z-20 flex flex-col gap-1 overflow-auto bg-[#241c18] p-3 text-[#f4ece3] transition-[width,transform] print:hidden lg:static lg:translate-x-0 rtl:lg:translate-x-0 ${
            mobileOpen ? 'translate-x-0' : 'max-lg:-translate-x-full max-lg:rtl:translate-x-full'
          } ${collapsed ? 'w-[220px] lg:w-[76px]' : 'w-[220px]'}`}
        >
          <div className={`mb-2 flex items-center px-2 py-2 ${labelsVisible ? '' : 'justify-center px-0'}`}>
            <Logo light markOnly={!labelsVisible} size="sm" />
          </div>
          {links.map(([to, label, area]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/guest'}
              title={label}
              aria-label={label}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2 ${
                  labelsVisible ? '' : 'justify-center px-0'
                } ${isActive ? 'bg-white/10 opacity-100' : 'opacity-80 hover:bg-white/10 hover:opacity-100'}`
              }
            >
              <span className="relative">
                <GuestNavIcon area={area} />
                {area === 'carts' && cartCount > 0 && (
                  <span className="absolute -top-1.5 -end-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ember px-1 text-[0.65rem] text-white">
                    {cartCount}
                  </span>
                )}
                {area === 'notification' && unread > 0 && (
                  <span className="absolute -top-1.5 -end-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ember px-1 text-[0.65rem] text-white">
                    {unread}
                  </span>
                )}
              </span>
              {labelsVisible && <span>{label}</span>}
            </NavLink>
          ))}
        </aside>
        <main className="min-h-0 min-w-0 flex-1 overflow-auto px-6 py-6 pb-12">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function RequireGuest({ children }: { children: ReactNode }) {
  const customer = useAppSelector((state) => state.auth.customer)
  const location = useLocation()
  if (!customer?.token) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  }
  return children
}

export function RequireStaff({ children }: { children: ReactNode }) {
  const staff = useAppSelector((state) => state.auth.staff)
  const dispatch = useAppDispatch()
  const active = isStaffSessionActive(staff)
  useEffect(() => {
    if (staff && !active) dispatch(logoutStaff())
  }, [staff, active, dispatch])
  if (!active) return <Navigate to="/staff/login" replace />
  return children
}

export function RequireArea({ area, children }: { area: StaffArea; children: ReactNode }) {
  const staff = useAppSelector((state) => state.auth.staff)
  if (!staffCan(staff, area)) return <Navigate to="/staff" replace />
  return children
}

function DialogClose({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  return (
    <button className={`${btnGhost} ${btnSmall}`} onClick={onClose}>{t('close')}</button>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm [&_input]:w-full [&_input]:rounded-xl [&_input]:border [&_input]:border-line [&_input]:bg-white [&_input]:px-3 [&_input]:py-2.5 [&_select]:w-full [&_select]:rounded-xl [&_select]:border [&_select]:border-line [&_select]:bg-white [&_select]:px-3 [&_select]:py-2.5 [&_span]:text-bark [&_textarea]:min-h-20 [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-xl [&_textarea]:border [&_textarea]:border-line [&_textarea]:bg-white [&_textarea]:px-3 [&_textarea]:py-2.5">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function Dialog({
  title: heading,
  open,
  onClose,
  children,
  wide,
}: {
  title: string
  open: boolean
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  if (!open) return null
  return (
    <div className={`fixed inset-0 grid place-items-center bg-ink/45 p-4 ${wide ? 'z-40' : 'z-50'}`} onClick={onClose}>
      <div className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-paper p-4 ${wide ? 'max-w-3xl' : 'max-w-lg'}`} onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className={title}>{heading}</h2>
          <DialogClose onClose={onClose} />
        </div>
        {children}
      </div>
    </div>
  )
}
