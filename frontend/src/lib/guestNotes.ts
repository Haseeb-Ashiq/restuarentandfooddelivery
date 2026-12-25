import type { GuestNotification, Order } from '../types'

function key(customerId: string) {
  return `rf_guest_notes_${customerId}`
}

export function readGuestNotes(customerId: string): GuestNotification[] {
  const raw = localStorage.getItem(key(customerId))
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as GuestNotification[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    localStorage.removeItem(key(customerId))
    return []
  }
}

function writeGuestNotes(customerId: string, notes: GuestNotification[]) {
  localStorage.setItem(key(customerId), JSON.stringify(notes.slice(0, 40)))
  window.dispatchEvent(new Event('rf-guest-notes'))
}

export function unreadGuestNotes(customerId: string) {
  return readGuestNotes(customerId).filter((note) => !note.read).length
}

export function markGuestNotesRead(customerId: string) {
  writeGuestNotes(
    customerId,
    readGuestNotes(customerId).map((note) => ({ ...note, read: true })),
  )
}

export function pushGuestOrderNote(customerId: string, order: Order) {
  const owner = typeof order.customer === 'string' ? order.customer : order.customer?._id
  if (owner && owner !== customerId) return
  const notes = readGuestNotes(customerId)
  const id = `${order._id}:${order.status}`
  if (notes.some((note) => note.id === id)) return
  const next: GuestNotification = {
    id,
    orderId: order._id,
    orderNumber: order.orderNumber,
    status: order.status,
    title: `Ticket ${order.orderNumber.slice(0, 8)}`,
    body: `Your order is now ${order.status}.`,
    at: order.updatedAt || order.createdAt || new Date().toISOString(),
    read: false,
  }
  writeGuestNotes(customerId, [next, ...notes])
}
