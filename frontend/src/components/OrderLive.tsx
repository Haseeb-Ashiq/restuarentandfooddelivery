import { useEffect } from 'react'
import { socket } from '../lib/socket'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { applyLiveTable, loadCatalog, removeLiveTable } from '../store/slices/catalogSlice'
import { applyLiveOrder } from '../store/slices/ordersSlice'
import type { DiningTable, Order } from '../types'

export function OrderLive() {
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const customer = useAppSelector((state) => state.auth.customer)
  const lastPlaced = useAppSelector((state) => state.orders.lastPlaced)

  useEffect(() => {
    const onOrder = (order: Order) => {
      if (order?._id) dispatch(applyLiveOrder(order))
      void dispatch(loadCatalog())
    }

    const onTable = (table: DiningTable) => {
      if (table?._id) dispatch(applyLiveTable(table))
    }

    const onTableDeleted = (table: { _id?: string }) => {
      if (table?._id) dispatch(removeLiveTable(table._id))
    }

    const onCatalog = (payload: { resource?: string }) => {
      if (payload?.resource === 'category') return
      void dispatch(loadCatalog())
    }

    socket.on('order:created', onOrder)
    socket.on('order:status', onOrder)
    socket.on('table:updated', onTable)
    socket.on('table:deleted', onTableDeleted)
    socket.on('catalog:updated', onCatalog)

    const join = () => {
      if (staff?.token) socket.emit('join:staff')
      if (customer?._id) socket.emit('join:customer', customer._id)
      if (lastPlaced?._id) socket.emit('join:order', lastPlaced._id)
    }

    if (socket.connected) join()
    socket.on('connect', join)

    return () => {
      socket.off('order:created', onOrder)
      socket.off('order:status', onOrder)
      socket.off('table:updated', onTable)
      socket.off('table:deleted', onTableDeleted)
      socket.off('catalog:updated', onCatalog)
      socket.off('connect', join)
    }
  }, [dispatch, staff?.token, customer?._id, lastPlaced?._id])

  return null
}
