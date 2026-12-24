import type { Order, OrderStatus, OrderType } from '../types'

export const DELIVERY_STEPS: OrderStatus[] = ['pending', 'preparing', 'dispatch', 'delivered', 'completed']
export const SERVICE_STEPS: OrderStatus[] = ['pending', 'preparing', 'ready', 'served', 'completed']

export function statusesFor(orderType: OrderType): OrderStatus[] {
  return orderType === 'delivery'
    ? [...DELIVERY_STEPS, 'cancelled']
    : [...SERVICE_STEPS, 'cancelled']
}

export function timelineSteps(orderType: OrderType): OrderStatus[] {
  return orderType === 'delivery' ? DELIVERY_STEPS : SERVICE_STEPS
}

export function normalizeStatus(order: Pick<Order, 'orderType' | 'status'>): OrderStatus {
  if (order.orderType !== 'delivery') return order.status
  if (order.status === 'ready') return 'dispatch'
  if (order.status === 'served') return 'delivered'
  return order.status
}

export function isActiveOrder(order: Pick<Order, 'status'>) {
  return order.status !== 'completed' && order.status !== 'cancelled'
}

export function stepTime(order: Order, status: OrderStatus) {
  const match = [...(order.statusHistory ?? [])].reverse().find((entry) => {
    if (entry.status === status) return true
    if (order.orderType === 'delivery' && status === 'dispatch' && entry.status === 'ready') return true
    if (order.orderType === 'delivery' && status === 'delivered' && entry.status === 'served') return true
    return false
  })
  if (match?.at) return match.at
  if (status === 'pending') return order.createdAt
  if (normalizeStatus(order) === status) return order.updatedAt
  return undefined
}
