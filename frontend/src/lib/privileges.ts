import type { StaffArea } from './roles'
import type { StaffRole } from '../types'

export const privilegeActions = ['view', 'create', 'edit', 'delete'] as const
export type PrivilegeAction = (typeof privilegeActions)[number]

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

export type ModulePrivileges = Record<PrivilegeAction, boolean>
export type UserPrivileges = Record<string, ModulePrivileges>
export type PrivilegeStore = Record<string, UserPrivileges>

const STORAGE_KEY = 'rf_privileges'

function emptyModule(): ModulePrivileges {
  return { view: false, create: false, edit: false, delete: false }
}

export function defaultPrivileges(role?: StaffRole): UserPrivileges {
  const manage = role === 'admin' || role === 'manager'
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
    if (!manage && module === 'settings') {
      flags.view = false
      flags.create = false
      flags.edit = false
      flags.delete = false
    }
    next[module] = flags
  }
  return next
}

export function readPrivilegeStore(): PrivilegeStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as PrivilegeStore
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function privilegesFor(userId: string, role?: StaffRole): UserPrivileges {
  const stored = readPrivilegeStore()[userId]
  const fallback = defaultPrivileges(role)
  if (!stored) return fallback
  const next: UserPrivileges = { ...fallback }
  for (const module of privilegeModules) {
    next[module] = { ...fallback[module], ...(stored[module] || {}) }
  }
  return next
}

export function savePrivileges(userId: string, privileges: UserPrivileges) {
  const store = readPrivilegeStore()
  store[userId] = privileges
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}
