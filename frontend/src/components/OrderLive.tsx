import { useEffect } from 'react'
import { socket } from '../lib/socket'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { applyLiveTable, loadCatalog, removeLiveTable } from '../store/slices/catalogSlice'
import { applyLiveOrder, rememberLiveOrder, removeLiveOrder } from '../store/slices/ordersSlice'
import { pushGuestOrderNote } from '../lib/guestNotes'
import { playMessageTone, unlockMessageTone } from '../lib/messageTone'
import { canAccess } from '../lib/roles'
import { canDeliveryBoySee, riderHasActiveRun } from '../lib/orderFlow'
import type { DiningTable, GuestMessage, Order } from '../types'

export function OrderLive() {
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const customer = useAppSelector((state) => state.auth.customer)
  const lastPlaced = useAppSelector((state) => state.orders.lastPlaced)
  const orders = useAppSelector((state) => state.orders.orders)

  useEffect(() => {
    const onOrder = (order: Order) => {
      if (order?._id) {
        dispatch(rememberLiveOrder(order))
        const busy = staff?.role === 'deliveryboy' && riderHasActiveRun(orders, staff._id, order._id)
        if (staff?.role === 'deliveryboy' && !canDeliveryBoySee(order, staff._id, busy)) {
          dispatch(removeLiveOrder(order._id))
        } else {
          dispatch(applyLiveOrder(order))
        }
      }
      if (customer?._id && order?._id) pushGuestOrderNote(customer._id, order)
      void dispatch(loadCatalog())
    }

    const onTable = (table: DiningTable) => {
      if (table?._id) dispatch(applyLiveTable(table))
    }

    const onTableDeleted = (table: { _id?: string }) => {
      if (table?._id) dispatch(removeLiveTable(table._id))
    }

    const onMessage = (message: GuestMessage) => {
      if (!message?._id) return
      const customerId = typeof message.customer === 'string' ? message.customer : String(message.customer)
      const guestReceived = Boolean(customer?._id && customer._id === customerId && message.from === 'house')
      const houseReceived = Boolean(staff?.token && canAccess(staff.role, 'messages') && message.from === 'guest')
      if (guestReceived || houseReceived) playMessageTone()
    }

    socket.on('order:created', onOrder)
    socket.on('order:status', onOrder)
    socket.on('delivery:offered', onOrder)
    socket.on('delivery:accepted', onOrder)
    socket.on('table:updated', onTable)
    socket.on('table:deleted', onTableDeleted)
    socket.on('message:created', onMessage)

    const join = () => {
      if (staff?.token) socket.emit('join:staff')
      if (staff?.token && staff.role === 'deliveryboy') socket.emit('join:delivery')
      if (staff?.token && canAccess(staff.role, 'messages')) socket.emit('join:house')
      if (customer?._id) socket.emit('join:customer', customer._id)
      if (lastPlaced?._id) socket.emit('join:order', lastPlaced._id)
    }

    if (socket.connected) join()
    socket.on('connect', join)

    const unlock = () => unlockMessageTone()
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)

    return () => {
      socket.off('order:created', onOrder)
      socket.off('order:status', onOrder)
      socket.off('delivery:offered', onOrder)
      socket.off('delivery:accepted', onOrder)
      socket.off('table:updated', onTable)
      socket.off('table:deleted', onTableDeleted)
      socket.off('message:created', onMessage)
      socket.off('connect', join)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [dispatch, staff?.token, staff?.role, staff?._id, customer?._id, lastPlaced?._id, orders])

  return null
}
