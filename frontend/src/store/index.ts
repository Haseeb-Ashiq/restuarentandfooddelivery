import { configureStore } from '@reduxjs/toolkit'
import authReducer from './slices/authSlice'
import cartReducer from './slices/cartSlice'
import catalogReducer from './slices/catalogSlice'
import ordersReducer from './slices/ordersSlice'
import peopleReducer from './slices/peopleSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    cart: cartReducer,
    catalog: catalogReducer,
    orders: ordersReducer,
    people: peopleReducer,
  },
})

store.subscribe(() => {
  const { items } = store.getState().cart
  localStorage.setItem('rf_cart', JSON.stringify(items))
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
