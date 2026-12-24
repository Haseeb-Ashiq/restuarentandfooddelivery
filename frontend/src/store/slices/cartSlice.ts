import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import type { CartItem } from '../../types'

function loadCart(): CartItem[] {
  const raw = localStorage.getItem('rf_cart')
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as CartItem[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: loadCart() },
  reducers: {
    addToCart(state, action: PayloadAction<Omit<CartItem, 'quantity'> & { quantity?: number }>) {
      const quantity = action.payload.quantity ?? 1
      const existing = state.items.find((item) => item.menuItem === action.payload.menuItem)
      if (existing) existing.quantity += quantity
      else state.items.push({ ...action.payload, quantity })
    },
    setQuantity(state, action: PayloadAction<{ menuItem: string; quantity: number }>) {
      const item = state.items.find((entry) => entry.menuItem === action.payload.menuItem)
      if (!item) return
      if (action.payload.quantity < 1) {
        state.items = state.items.filter((entry) => entry.menuItem !== action.payload.menuItem)
        return
      }
      item.quantity = action.payload.quantity
    },
    setNote(state, action: PayloadAction<{ menuItem: string; specialInstructions: string }>) {
      const item = state.items.find((entry) => entry.menuItem === action.payload.menuItem)
      if (item) item.specialInstructions = action.payload.specialInstructions
    },
    removeFromCart(state, action: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.menuItem !== action.payload)
    },
    clearCart(state) {
      state.items = []
    },
  },
})

export const { addToCart, setQuantity, setNote, removeFromCart, clearCart } = cartSlice.actions
export default cartSlice.reducer
