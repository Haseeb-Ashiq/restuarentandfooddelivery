import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { loginCustomer, loginStaff } from '../../api/auth'
import { errorMessage } from '../../api/client'
import { isStaffRole } from '../../lib/roles'
import { isStaffSessionActive } from '../../lib/session'
import { dictionaries } from '../../i18n/messages'
import { readStoredLanguage } from '../../i18n/LanguageContext'
import type { Customer, StaffUser } from '../../types'

function translateAuth(key: 'notStaffRole' | 'loginFailed') {
  return dictionaries[readStoredLanguage()][key]
}

const STAFF_KEY = 'rf_staff'
const CUSTOMER_KEY = 'rf_customer'

function readStored<T>(key: string): T | null {
  const raw = localStorage.getItem(key)
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    localStorage.removeItem(key)
    return null
  }
}

function readStaffSession() {
  const staff = readStored<StaffUser>(STAFF_KEY)
  if (!staff) return null
  if (!isStaffSessionActive(staff)) {
    localStorage.removeItem(STAFF_KEY)
    return null
  }
  return staff
}

interface AuthState {
  staff: StaffUser | null
  customer: Customer | null
  status: 'idle' | 'loading'
  error: string | null
}

const initialState: AuthState = {
  staff: readStaffSession(),
  customer: readStored<Customer>(CUSTOMER_KEY),
  status: 'idle',
  error: null,
}

export const signInStaff = createAsyncThunk(
  'auth/staff',
  async (input: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const user = await loginStaff(input.email, input.password)
      if (!isStaffRole(user.role)) {
        return rejectWithValue(translateAuth('notStaffRole'))
      }
      if (!user.token) {
        return rejectWithValue(translateAuth('loginFailed'))
      }
      return user
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const signInCustomer = createAsyncThunk(
  'auth/customer',
  async (input: { email: string; password: string }, { rejectWithValue }) => {
    try {
      return await loginCustomer(input.email, input.password)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logoutStaff(state) {
      state.staff = null
      localStorage.removeItem(STAFF_KEY)
    },
    logoutCustomer(state) {
      state.customer = null
      localStorage.removeItem(CUSTOMER_KEY)
    },
    setStaff(state, action: { payload: StaffUser }) {
      const token = action.payload.token ?? state.staff?.token
      state.staff = { ...action.payload, token }
      localStorage.setItem(STAFF_KEY, JSON.stringify(state.staff))
    },
    setCustomer(state, action: { payload: Customer }) {
      const token = action.payload.token ?? state.customer?.token
      state.customer = { ...action.payload, token }
      localStorage.setItem(CUSTOMER_KEY, JSON.stringify(state.customer))
    },
    clearAuthError(state) {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(signInStaff.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(signInStaff.fulfilled, (state, action) => {
        state.status = 'idle'
        state.staff = action.payload
        localStorage.setItem(STAFF_KEY, JSON.stringify(action.payload))
      })
      .addCase(signInStaff.rejected, (state, action) => {
        state.status = 'idle'
        state.error = String(action.payload ?? translateAuth('loginFailed'))
      })
      .addCase(signInCustomer.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(signInCustomer.fulfilled, (state, action) => {
        state.status = 'idle'
        state.customer = action.payload
        localStorage.setItem(CUSTOMER_KEY, JSON.stringify(action.payload))
      })
      .addCase(signInCustomer.rejected, (state, action) => {
        state.status = 'idle'
        state.error = String(action.payload ?? translateAuth('loginFailed'))
      })
  },
})

export const { logoutStaff, logoutCustomer, clearAuthError, setCustomer, setStaff } = authSlice.actions
export default authSlice.reducer
