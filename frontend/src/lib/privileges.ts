import type { PrivilegeAction, StaffRole, StaffUser, UserPrivileges } from '../types'
import type { StaffArea } from './roles'
import { canAccess } from './roles'

export const privilegeActions = ['view', 'create', 'edit', 'delete'] as const

export const privilegeModules: StaffArea[] = [
  'dashboard',
  'ticket',
  'categories',
  'menu',
  'media',
  'designs',
  'tables',
  'orders',
  'guests',
  'team',
  'messages',
  'reports',
  'settings',
]

export type { PrivilegeAction, UserPrivileges }

function emptyModule() {
  return { view: false, create: false, edit: false, delete: false }
}

export function defaultPrivileges(role?: StaffRole): UserPrivileges {
  const next: UserPrivileges = {}
  for (const module of privilegeModules) {
    const flags = emptyModule()
    if (role === 'admin') {
      flags.view = true
      flags.create = true
      flags.edit = true
      flags.delete = true
    } else if (role === 'manager') {
      flags.view = module !== 'reports'
      flags.create = flags.view && module !== 'dashboard'
      flags.edit = flags.create
      flags.delete = flags.create && module !== 'settings'
    } else if (role === 'waiter') {
      flags.view = ['dashboard', 'ticket', 'tables', 'orders', 'guests'].includes(module)
      flags.create = module === 'ticket' || module === 'orders'
      flags.edit = module === 'orders' || module === 'tables'
    } else if (role === 'cashier') {
      flags.view = ['dashboard', 'ticket', 'orders', 'guests'].includes(module)
      flags.create = module === 'ticket' || module === 'orders'
      flags.edit = module === 'orders'
    } else if (role === 'deliveryboy') {
      flags.view = module === 'dashboard' || module === 'orders'
      flags.edit = module === 'orders'
    }
    next[module] = flags
  }
  return next
}

export function normalizePrivileges(raw: UserPrivileges | undefined, role?: StaffRole): UserPrivileges {
  const fallback = defaultPrivileges(role)
  const next: UserPrivileges = {}
  for (const module of privilegeModules) {
    const incoming = raw?.[module]
    const flags = { ...fallback[module], ...(incoming || {}) }
    if (flags.create || flags.edit || flags.delete) flags.view = true
    next[module] = flags
  }
  return next
}

export function privilegesFor(user: Pick<StaffUser, 'role' | 'privileges'> | undefined): UserPrivileges {
  if (!user) return defaultPrivileges()
  if (user.role === 'admin') return defaultPrivileges('admin')
  return normalizePrivileges(user.privileges, user.role)
}

export function staffCan(
  staff: Pick<StaffUser, 'role' | 'privileges'> | null | undefined,
  area: StaffArea,
  action: PrivilegeAction = 'view',
) {
  if (!staff) return false
  if (staff.role === 'admin') return true
  const module = area === 'guestProfiles' ? 'guests' : area
  const privileges = privilegesFor(staff)
  if (privileges[module]?.[action]) return true
  if (!staff.privileges && action === 'view') return canAccess(staff.role, area)
  return false
}
