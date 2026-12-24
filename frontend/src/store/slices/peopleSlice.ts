import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { deleteCustomer, deleteUser, fetchCustomers, fetchUsers, registerStaff, updateUser } from '../../api/auth'
import { errorMessage } from '../../api/client'
import type { Customer, StaffRole, StaffUser } from '../../types'

interface PeopleState {
  customers: Customer[]
  users: StaffUser[]
  status: 'idle' | 'loading'
  saving: boolean
  error: string | null
}

const initialState: PeopleState = {
  customers: [],
  users: [],
  status: 'idle',
  saving: false,
  error: null,
}

export const loadCustomers = createAsyncThunk('people/customers', async (_, { rejectWithValue }) => {
  try {
    return await fetchCustomers()
  } catch (error) {
    return rejectWithValue(errorMessage(error))
  }
})

export const removeCustomer = createAsyncThunk(
  'people/customers/remove',
  async (id: string, { rejectWithValue }) => {
    try {
      await deleteCustomer(id)
      return id
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const loadUsers = createAsyncThunk('people/users', async (_, { rejectWithValue }) => {
  try {
    return await fetchUsers()
  } catch (error) {
    return rejectWithValue(errorMessage(error))
  }
})

export const createUser = createAsyncThunk(
  'people/users/create',
  async (
    input: { name: string; email: string; password: string; role: StaffRole; phone?: string; image?: File | null },
    { rejectWithValue },
  ) => {
    try {
      return await registerStaff(input)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const saveUser = createAsyncThunk(
  'people/users/save',
  async (input: { id: string; body: Partial<StaffUser>; image?: File | null }, { rejectWithValue }) => {
    try {
      return await updateUser(input.id, input.body, input.image)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const removeUser = createAsyncThunk(
  'people/users/remove',
  async (id: string, { rejectWithValue }) => {
    try {
      await deleteUser(id)
      return id
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

const peopleSlice = createSlice({
  name: 'people',
  initialState,
  reducers: {
    clearPeopleError(state) {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadCustomers.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(loadCustomers.fulfilled, (state, action) => {
        state.status = 'idle'
        state.customers = action.payload
      })
      .addCase(loadCustomers.rejected, (state, action) => {
        state.status = 'idle'
        state.error = String(action.payload)
      })
      .addCase(removeCustomer.fulfilled, (state, action) => {
        state.customers = state.customers.filter((item) => item._id !== action.payload)
      })
      .addCase(removeCustomer.rejected, (state, action) => {
        state.error = String(action.payload)
      })
      .addCase(loadUsers.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(loadUsers.fulfilled, (state, action) => {
        state.status = 'idle'
        state.users = action.payload
      })
      .addCase(loadUsers.rejected, (state, action) => {
        state.status = 'idle'
        state.error = String(action.payload)
      })
      .addCase(createUser.pending, (state) => {
        state.saving = true
        state.error = null
      })
      .addCase(createUser.fulfilled, (state, action) => {
        state.saving = false
        state.users.unshift(action.payload)
      })
      .addCase(createUser.rejected, (state, action) => {
        state.saving = false
        state.error = String(action.payload)
      })
      .addCase(saveUser.pending, (state) => {
        state.saving = true
        state.error = null
      })
      .addCase(saveUser.fulfilled, (state, action) => {
        state.saving = false
        state.users = state.users.map((item) => (item._id === action.payload._id ? { ...item, ...action.payload } : item))
      })
      .addCase(saveUser.rejected, (state, action) => {
        state.saving = false
        state.error = String(action.payload)
      })
      .addCase(removeUser.fulfilled, (state, action) => {
        state.users = state.users.filter((item) => item._id !== action.payload)
      })
      .addCase(removeUser.rejected, (state, action) => {
        state.error = String(action.payload)
      })
  },
})

export const { clearPeopleError } = peopleSlice.actions
export default peopleSlice.reducer
