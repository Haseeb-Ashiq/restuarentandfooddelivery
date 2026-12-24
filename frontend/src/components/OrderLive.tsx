import { useEffect } from 'react'
import { socket } from '../lib/socket'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { applyLiveOrder } from '../store/slices/ordersSlice'
import type { Order } from '../types'

export function OrderLive() {
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const customer = useAppSelector((state) => state.auth.customer)
  const lastPlaced = useAppSelector((state) => state.orders.lastPlaced)

  useEffect(() => {
    const onOrder = (order: Order) => {
      if (order?._id) dispatch(applyLiveOrder(order))
    }

    socket.on('order:created', onOrder)
    socket.on('order:status', onOrder)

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
      socket.off('connect', join)
    }
  }, [dispatch, staff?.token, customer?._id, lastPlaced?._id])

  return null
}
