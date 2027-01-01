import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import { acceptDelivery, fetchOrders, placeOrder, updateOrderStatus, verifyDeliveryOtp } from '../../api/restaurant'
import { errorMessage } from '../../api/client'
import { dictionaries } from '../../i18n/messages'
import { readStoredLanguage } from '../../i18n/LanguageContext'
import type { Order, OrderStatus, OrderType, Pagination, PaymentMethod } from '../../types'

function translateOrder(key: 'couldNotLoadOrders' | 'couldNotPlaceOrder' | 'couldNotUpdateOrder' | 'couldNotAcceptDelivery' | 'couldNotVerifyOtp') {
  return dictionaries[readStoredLanguage()][key]
}

interface OrdersState {
  orders: Order[]
  pagination: Pagination | null
  status: 'idle' | 'loading'
  placing: boolean
  busyId: string | null
  error: string | null
  lastPlaced: Order | null
  lastLiveOrder: Order | null
}

const initialState: OrdersState = {
  orders: [],
  pagination: null,
  status: 'idle',
  placing: false,
  busyId: null,
  error: null,
  lastPlaced: null,
  lastLiveOrder: null,
}

export const loadOrders = createAsyncThunk(
  'orders/load',
  async (
    input: { page?: number; limit?: number; q?: string; status?: string; date?: string; tzOffset?: number } | undefined,
    { rejectWithValue },
  ) => {
    try {
      return await fetchOrders(input?.page ?? 1, input?.limit ?? 12, {
        q: input?.q,
        status: input?.status,
        date: input?.date,
        tzOffset: input?.tzOffset,
      })
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

function upsertOrder(state: OrdersState, incoming: Order) {
  const index = state.orders.findIndex((order) => order._id === incoming._id)
  if (index >= 0) state.orders[index] = { ...state.orders[index], ...incoming }
  else state.orders = [incoming, ...state.orders]
  if (state.lastPlaced?._id === incoming._id) {
    state.lastPlaced = { ...state.lastPlaced, ...incoming }
  }
}

export const confirmOrderStatus = createAsyncThunk(
  'orders/status',
  async (input: { id: string; status: OrderStatus; cancelReason?: string }, { rejectWithValue }) => {
    try {
      return await updateOrderStatus(input.id, input.status, input.cancelReason)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const claimDelivery = createAsyncThunk(
  'orders/accept',
  async (id: string, { rejectWithValue }) => {
    try {
      return await acceptDelivery(id)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const confirmDeliveryOtp = createAsyncThunk(
  'orders/verify-otp',
  async (input: { id: string; otp: string }, { rejectWithValue }) => {
    try {
      return await verifyDeliveryOtp(input.id, input.otp)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const submitOrder = createAsyncThunk(
  'orders/submit',
  async (
    input: {
      items: {
        menuItem: string
        name: string
        unitPrice: number
        quantity: number
        specialInstructions?: string
      }[]
      customer?: string
      table?: string
      orderType: OrderType
      guestName?: string
      guestPhone?: string
      deliveryAddress?: { line1: string; area?: string; city: string; notes?: string }
      paymentMethod?: PaymentMethod
      paymentIntentId?: string
    },
    { rejectWithValue },
  ) => {
    try {
      return await placeOrder(input)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

const ordersSlice = createSlice({
  name: 'orders',
  initialState,
  reducers: {
    clearOrderError(state) {
      state.error = null
    },
    rememberLiveOrder(state, action: PayloadAction<Order>) {
      state.lastLiveOrder = action.payload
    },
    applyLiveOrder(state, action: PayloadAction<Order>) {
      const incoming = action.payload
      state.lastLiveOrder = incoming
      const index = state.orders.findIndex((order) => order._id === incoming._id)
      if (index >= 0) state.orders[index] = { ...state.orders[index], ...incoming }
      else state.orders = [incoming, ...state.orders]
      if (state.lastPlaced?._id === incoming._id) {
        state.lastPlaced = { ...state.lastPlaced, ...incoming }
      }
    },
    removeLiveOrder(state, action: PayloadAction<string>) {
      state.orders = state.orders.filter((order) => order._id !== action.payload)
      if (state.lastPlaced?._id === action.payload) state.lastPlaced = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadOrders.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(loadOrders.fulfilled, (state, action) => {
        state.status = 'idle'
        state.orders = action.payload.orders ?? []
        state.pagination = action.payload.pagination ?? null
      })
      .addCase(loadOrders.rejected, (state, action) => {
        state.status = 'idle'
        state.error = String(action.payload ?? translateOrder('couldNotLoadOrders'))
      })
      .addCase(submitOrder.pending, (state) => {
        state.placing = true
        state.error = null
      })
      .addCase(submitOrder.fulfilled, (state, action) => {
        state.placing = false
        state.lastPlaced = action.payload
        state.orders = [action.payload, ...state.orders]
      })
      .addCase(submitOrder.rejected, (state, action) => {
        state.placing = false
        state.error = String(action.payload ?? translateOrder('couldNotPlaceOrder'))
      })
      .addCase(confirmOrderStatus.pending, (state, action) => {
        state.busyId = action.meta.arg.id
        state.error = null
      })
      .addCase(confirmOrderStatus.fulfilled, (state, action) => {
        state.busyId = null
        const incoming = action.payload
        state.orders = state.orders.map((order) =>
          order._id === incoming._id ? { ...order, ...incoming } : order,
        )
        if (state.lastPlaced?._id === incoming._id) state.lastPlaced = { ...state.lastPlaced, ...incoming }
      })
      .addCase(confirmOrderStatus.rejected, (state, action) => {
        state.busyId = null
        state.error = String(action.payload ?? translateOrder('couldNotUpdateOrder'))
      })
      .addCase(claimDelivery.pending, (state, action) => {
        state.busyId = action.meta.arg
        state.error = null
      })
      .addCase(claimDelivery.fulfilled, (state, action) => {
        state.busyId = null
        upsertOrder(state, action.payload)
      })
      .addCase(claimDelivery.rejected, (state, action) => {
        state.busyId = null
        state.error = String(action.payload ?? translateOrder('couldNotAcceptDelivery'))
      })
      .addCase(confirmDeliveryOtp.pending, (state, action) => {
        state.busyId = action.meta.arg.id
        state.error = null
      })
      .addCase(confirmDeliveryOtp.fulfilled, (state, action) => {
        state.busyId = null
        upsertOrder(state, action.payload)
      })
      .addCase(confirmDeliveryOtp.rejected, (state, action) => {
        state.busyId = null
        state.error = String(action.payload ?? translateOrder('couldNotVerifyOtp'))
      })
  },
})

export const { clearOrderError, rememberLiveOrder, applyLiveOrder, removeLiveOrder } = ordersSlice.actions
export default ordersSlice.reducer
