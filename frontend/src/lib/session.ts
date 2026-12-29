import { isStaffRole } from './roles'
import type { StaffUser } from '../types'

function decodeJwtPayload(token: string) {
  const part = token.split('.')[1]
  if (!part) return null
  try {
    const padded = part.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (part.length % 4)) % 4)
    return JSON.parse(atob(padded)) as { exp?: number }
  } catch {
    return null
  }
}

export function isStaffSessionActive(staff: Pick<StaffUser, 'token' | 'role'> | null) {
  if (!staff?.token || !isStaffRole(staff.role)) return false
  const payload = decodeJwtPayload(staff.token)
  if (!payload?.exp) return false
  return payload.exp * 1000 > Date.now()
}
