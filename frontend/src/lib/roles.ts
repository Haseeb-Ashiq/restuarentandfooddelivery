import type { StaffRole } from '../types'

export type StaffArea =
  | 'dashboard'
  | 'categories'
  | 'menu'
  | 'media'
  | 'designs'
  | 'tables'
  | 'orders'
  | 'ticket'
  | 'guests'
  | 'guestProfiles'
  | 'team'
  | 'reports'
  | 'messages'
  | 'settings'

export const staffRoles: StaffRole[] = ['admin', 'manager', 'waiter', 'cashier', 'deliveryboy']

const access: Record<Exclude<StaffRole, 'customer'>, StaffArea[]> = {
  admin: ['dashboard', 'categories', 'menu', 'media', 'designs', 'tables', 'orders', 'ticket', 'guests', 'guestProfiles', 'team', 'reports', 'messages', 'settings'],
  manager: ['dashboard', 'categories', 'menu', 'media', 'designs', 'tables', 'orders', 'ticket', 'guests', 'guestProfiles', 'team', 'messages', 'settings'],
  waiter: ['dashboard', 'tables', 'orders', 'ticket', 'guests'],
  cashier: ['dashboard', 'orders', 'ticket', 'guests'],
  deliveryboy: ['dashboard', 'orders'],
}

export function isStaffRole(role?: string): role is Exclude<StaffRole, 'customer'> {
  return role === 'admin' || role === 'manager' || role === 'waiter' || role === 'cashier' || role === 'deliveryboy'
}

export function canAccess(role: StaffRole | undefined, area: StaffArea) {
  if (!isStaffRole(role)) return false
  return access[role].includes(area)
}

export function roleLabel(role?: string) {
  if (!role) return 'Staff'
  return role.charAt(0).toUpperCase() + role.slice(1)
}

export function roleHomeCopy(role?: StaffRole) {
  if (role === 'waiter') return 'Tables, tickets, and the floor.'
  if (role === 'cashier') return 'Tickets and guest accounts.'
  if (role === 'deliveryboy') return 'Accept ready tickets, ride to the door, then complete with the guest code.'
  if (role === 'manager') return 'Menu, room, and the team on duty.'
  return 'The full house, from the menu to the team.'
}
