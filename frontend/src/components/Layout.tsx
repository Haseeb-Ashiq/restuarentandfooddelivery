import type { ReactNode } from 'react'
import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { canAccess, isStaffRole, roleLabel } from '../lib/roles'
import type { StaffArea } from '../lib/roles'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { logoutCustomer, logoutStaff } from '../store/slices/authSlice'
import { alert, btnGhost, btnSmall, title } from '../ui'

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

export function StaffLayout() {
  const staff = useAppSelector((state) => state.auth.staff)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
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

  return (
    <>
      <header className={header}>
        <NavLink to="/" className={brand}>
          <span className={mark} />
          Rue & Ember
        </NavLink>
        <div className={nav}>
          <span className="text-[#f6efe4]/80">{staff?.name} · {roleLabel(staff?.role)}</span>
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
      <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-[220px_1fr]">
        <aside className="flex gap-1 overflow-auto bg-[#241c18] p-3 text-[#f4ece3] lg:flex-col">
          {visible.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/staff'}
              className={({ isActive }) =>
                `rounded-xl px-3 py-2 ${isActive ? 'bg-white/10 opacity-100' : 'opacity-80 hover:bg-white/10 hover:opacity-100'}`
              }
            >
              {label}
            </NavLink>
          ))}
        </aside>
        <main className="px-6 py-6 pb-12">
          {staff?.isActive === false && (
            <p className={`${alert} mb-4`}>
              This account is still marked inactive. An admin can activate it from Team. The API still accepts the login.
            </p>
          )}
          <Outlet />
        </main>
      </div>
    </>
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
