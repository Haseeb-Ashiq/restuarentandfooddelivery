import type { Order, OrderStatus, OrderType } from '../types'

export const DELIVERY_STEPS: OrderStatus[] = ['pending', 'preparing', 'ready', 'dispatch', 'delivered', 'completed']
export const SERVICE_STEPS: OrderStatus[] = ['pending', 'preparing', 'ready', 'served', 'completed']
export const DELIVERY_OFFER_STATUSES: OrderStatus[] = ['ready', 'dispatch']
export const DELIVERY_BOY_STATUSES: OrderStatus[] = ['delivered', 'completed']

export function statusesFor(orderType: OrderType): OrderStatus[] {
  return orderType === 'delivery'
    ? [...DELIVERY_STEPS, 'cancelled']
    : [...SERVICE_STEPS, 'cancelled']
}

export function riderId(order: Pick<Order, 'deliveryBoy'>) {
  if (!order.deliveryBoy) return ''
  const id = typeof order.deliveryBoy === 'string' ? order.deliveryBoy : order.deliveryBoy._id
  return id ? String(id) : ''
}

export function isDeliveryOffer(order: Pick<Order, 'orderType' | 'status' | 'deliveryBoy'>) {
  return order.orderType === 'delivery' && DELIVERY_OFFER_STATUSES.includes(order.status) && !riderId(order)
}

export function isAssignedRider(order: Pick<Order, 'deliveryBoy'>, staffId?: string) {
  return Boolean(staffId && riderId(order) === String(staffId))
}

export function riderHasActiveRun(
  orders: Pick<Order, '_id' | 'deliveryBoy' | 'status'>[],
  staffId?: string,
  exceptOrderId?: string,
) {
  return orders.some(
    (order) =>
      isAssignedRider(order, staffId) &&
      isActiveOrder(order) &&
      order._id !== exceptOrderId,
  )
}

export function canDeliveryBoySee(
  order: Pick<Order, 'orderType' | 'status' | 'deliveryBoy'>,
  staffId?: string,
  busy = false,
) {
  if (order.orderType !== 'delivery') return false
  if (isAssignedRider(order, staffId)) return true
  return !busy && isDeliveryOffer(order)
}

export function riderStatusOptions(order: Pick<Order, 'orderType' | 'status' | 'deliveryOtpVerified'>): OrderStatus[] {
  const current = normalizeStatus(order)
  const options: OrderStatus[] = [current]
  if (DELIVERY_OFFER_STATUSES.includes(current) && !options.includes('delivered')) options.push('delivered')
  if (current === 'delivered' && order.deliveryOtpVerified && !options.includes('completed')) options.push('completed')
  return options
}

export function timelineSteps(orderType: OrderType): OrderStatus[] {
  return orderType === 'delivery' ? DELIVERY_STEPS : SERVICE_STEPS
}

export function normalizeStatus(order: Pick<Order, 'orderType' | 'status'>): OrderStatus {
  if (order.orderType !== 'delivery') return order.status
  if (order.status === 'served') return 'delivered'
  return order.status
}

export function isActiveOrder(order: Pick<Order, 'status'>) {
  return order.status !== 'completed' && order.status !== 'cancelled'
}

export function stepTime(order: Order, status: OrderStatus) {
  const match = [...(order.statusHistory ?? [])].reverse().find((entry) => {
    if (entry.status === status) return true
    if (order.orderType === 'delivery' && status === 'delivered' && entry.status === 'served') return true
    return false
  })
  if (match?.at) return match.at
  if (status === 'pending') return order.createdAt
  if (normalizeStatus(order) === status) return order.updatedAt
  return undefined
}
