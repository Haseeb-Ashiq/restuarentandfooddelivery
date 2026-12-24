import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { canAccess, isStaffRole, roleLabel } from '../lib/roles'
import type { StaffArea } from '../lib/roles'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { logoutCustomer, logoutStaff } from '../store/slices/authSlice'
import { alert, btnGhost, btnSmall, title } from '../ui'

const SIDEBAR_KEY = 'rf_staff_sidebar'

const header = 'sticky top-0 z-20 flex items-center justify-between gap-4 bg-ink/95 px-[4vw] py-3.5 text-[#f6efe4] backdrop-blur'
const brand = 'flex items-center gap-3 font-serif text-xl tracking-tight'
const mark =
  'size-8 rounded-full bg-[radial-gradient(circle_at_40%_35%,#f0c27a,#c4512c_55%,#6d2412)] shadow-[inset_0_0_0_2px_rgba(255,244,226,0.35)]'
const nav = 'flex items-center gap-3 text-sm sm:gap-4 sm:text-base'
const navLink = 'opacity-85 hover:opacity-100'
const ghostOnDark = `${btnGhost} ${btnSmall} border-[#f6efe4]/40 text-[#f6efe4]`

export function SiteLayout() {
  const cartCount = useAppSelector((state) =>
    state.cart.items.reduce((sum, item) => sum + item.quantity, 0),
  )
  const customer = useAppSelector((state) => state.auth.customer)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()

  return (
    <>
      <header className={header}>
        <NavLink to="/" className={brand}>
          <span className={mark} />
          Rue & Ember
        </NavLink>
        <nav className={nav}>
          <NavLink to="/menu" className={navLink}>Menu</NavLink>
          <NavLink to="/orders" className={navLink}>Orders</NavLink>
          <NavLink to="/cart" className={`relative ${navLink}`}>
            Cart
            {cartCount > 0 && (
              <span className="absolute -top-2 -right-3 grid h-4 min-w-4 place-items-center rounded-full bg-ember px-1 text-[0.72rem] text-white">
                {cartCount}
              </span>
            )}
          </NavLink>
          {customer ? (
            <>
              <NavLink to="/account" className={navLink}>{customer.name}</NavLink>
              <button
                className={ghostOnDark}
                onClick={() => {
                  dispatch(logoutCustomer())
                  navigate('/')
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <NavLink to="/login" className={navLink}>Sign in</NavLink>
          )}
          <NavLink to="/staff" className={navLink}>Staff</NavLink>
        </nav>
      </header>
      <Outlet />
      <footer className="flex justify-between gap-4 border-t border-line px-[4vw] py-8 text-bark">
        <span>Rue & Ember · supper from five</span>
        <span>12 Lantern Street</span>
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

function StaffNavIcon({ area }: { area: StaffArea }) {
  const common = { viewBox: '0 0 24 24', className: 'size-5 shrink-0', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true as const }
  if (area === 'floor') {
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
  const links: [string, string, StaffArea][] = [
    ['/staff', 'Floor', 'floor'],
    ['/staff/ticket', 'New ticket', 'ticket'],
    ['/staff/categories', 'Categories', 'categories'],
    ['/staff/menu', 'Menu', 'menu'],
    ['/staff/tables', 'Tables', 'tables'],
    ['/staff/orders', 'Orders', 'orders'],
    ['/staff/customers', 'Guests', 'guests'],
    ['/staff/team', 'Team', 'team'],
    ['/staff/reports', 'Reports', 'reports'],
  ]
  const visible = links.filter(([, , area]) => canAccess(staff?.role, area))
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
      <header className={`${header} shrink-0`}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full border border-[#f6efe4]/40 text-[#f6efe4]"
            aria-label={desktop ? (collapsed ? 'Expand sidebar' : 'Collapse sidebar') : mobileOpen ? 'Close sidebar' : 'Open sidebar'}
            aria-expanded={sidebarOpen}
            onClick={toggleSidebar}
          >
            <MenuToggleIcon />
          </button>
          <NavLink to="/" className={brand}>
            <span className={mark} />
            Rue & Ember
          </NavLink>
        </div>
        <div className={nav}>
          <span className="hidden text-[#f6efe4]/80 sm:inline">{staff?.name} · {roleLabel(staff?.role)}</span>
          <button
            className={ghostOnDark}
            onClick={() => {
              dispatch(logoutStaff())
              navigate('/staff/login')
            }}
          >
            Sign out
          </button>
        </div>
      </header>
      <div className="relative flex min-h-0 flex-1">
        {mobileOpen && (
          <button
            type="button"
            className="absolute inset-0 z-10 bg-ink/45 lg:hidden"
            aria-label="Close sidebar"
            onClick={() => setMobileOpen(false)}
          />
        )}
        <aside
          className={`absolute inset-y-0 left-0 z-20 flex flex-col gap-1 overflow-auto bg-[#241c18] p-3 text-[#f4ece3] transition-[width,transform] lg:static lg:translate-x-0 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          } ${collapsed ? 'w-[220px] lg:w-[76px]' : 'w-[220px]'}`}
        >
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
        </aside>
        <main className="min-h-0 min-w-0 flex-1 overflow-auto px-6 py-6 pb-12">
          {staff?.isActive === false && (
            <p className={`${alert} mb-4`}>
              This account is still marked inactive. An admin can activate it from Team. The API still accepts the login.
            </p>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function RequireStaff({ children }: { children: ReactNode }) {
  const staff = useAppSelector((state) => state.auth.staff)
  if (!staff?.token || !isStaffRole(staff.role)) return <Navigate to="/staff/login" replace />
  return children
}

export function RequireArea({ area, children }: { area: StaffArea; children: ReactNode }) {
  const staff = useAppSelector((state) => state.auth.staff)
  if (!canAccess(staff?.role, area)) return <Navigate to="/staff" replace />
  return children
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
}: {
  title: string
  open: boolean
  onClose: () => void
  children: ReactNode
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-ink/45 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl bg-paper p-4" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className={title}>{heading}</h2>
          <button className={`${btnGhost} ${btnSmall}`} onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>
  )
}
