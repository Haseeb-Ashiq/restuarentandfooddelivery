import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import {
  addCategory,
  addMenu,
  addTable,
  deleteCategory,
  deleteMenu,
  deleteTable,
  fetchCategories,
  fetchMenus,
  fetchTables,
  updateCategory,
  updateMenu,
  updateTable,
} from '../../api/restaurant'
import { errorMessage } from '../../api/client'
import { dictionaries } from '../../i18n/messages'
import { readStoredLanguage } from '../../i18n/LanguageContext'
import type { Category, DiningTable, MenuItem } from '../../types'

function translateCatalog(key: 'couldNotLoadMenu') {
  return dictionaries[readStoredLanguage()][key]
}

interface CatalogState {
  categories: Category[]
  menus: MenuItem[]
  tables: DiningTable[]
  status: 'idle' | 'loading'
  saving: boolean
  busyId: string | null
  error: string | null
}

const initialState: CatalogState = {
  categories: [],
  menus: [],
  tables: [],
  status: 'idle',
  saving: false,
  busyId: null,
  error: null,
}

function markBusy(state: CatalogState, id?: string) {
  state.saving = true
  state.busyId = id ?? null
  state.error = null
}

function clearBusy(state: CatalogState) {
  state.saving = false
  state.busyId = null
}

export const loadCatalog = createAsyncThunk('catalog/load', async (_, { rejectWithValue }) => {
  try {
    const [categories, menus, tables] = await Promise.all([
      fetchCategories(),
      fetchMenus(),
      fetchTables(),
    ])
    return { categories, menus, tables }
  } catch (error) {
    return rejectWithValue(errorMessage(error))
  }
})

export const createCategory = createAsyncThunk(
  'catalog/category/create',
  async (
    input: { name: string; description: string; image?: File | null; mediaUrl?: string; mediaName?: string },
    { rejectWithValue },
  ) => {
    try {
      return await addCategory(input)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const saveCategory = createAsyncThunk(
  'catalog/category/save',
  async (
    input: { id: string; body: Partial<Category>; image?: File | null; mediaUrl?: string; mediaName?: string },
    { rejectWithValue },
  ) => {
    try {
      return await updateCategory(input.id, input.body, input.image, {
        url: input.mediaUrl,
        name: input.mediaName,
      })
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const removeCategory = createAsyncThunk(
  'catalog/category/remove',
  async (id: string, { rejectWithValue }) => {
    try {
      await deleteCategory(id)
      return id
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const createMenu = createAsyncThunk(
  'catalog/menu/create',
  async (
    input: {
      name: string
      description: string
      categoryId: string
      price: number
      discount?: number
      discountDurationMinutes?: number
      discountStartsAt?: string | null
      discountEndsAt?: string | null
      images?: File[]
      mediaUrls?: string[]
    },
    { rejectWithValue },
  ) => {
    try {
      return await addMenu(input)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const saveMenu = createAsyncThunk(
  'catalog/menu/save',
  async (
    input: { id: string; body: Partial<MenuItem>; images?: File[]; mediaUrls?: string[] },
    { rejectWithValue },
  ) => {
    try {
      return await updateMenu(input.id, input.body, input.images, input.mediaUrls)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const removeMenu = createAsyncThunk(
  'catalog/menu/remove',
  async (id: string, { rejectWithValue }) => {
    try {
      await deleteMenu(id)
      return id
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const createTable = createAsyncThunk(
  'catalog/table/create',
  async (capacity: number, { rejectWithValue }) => {
    try {
      return await addTable(capacity)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const saveTable = createAsyncThunk(
  'catalog/table/save',
  async (input: { id: string; body: Partial<DiningTable> }, { rejectWithValue }) => {
    try {
      return await updateTable(input.id, input.body)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

export const removeTable = createAsyncThunk(
  'catalog/table/remove',
  async (id: string, { rejectWithValue }) => {
    try {
      await deleteTable(id)
      return id
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  },
)

const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {
    clearCatalogError(state) {
      state.error = null
    },
    applyLiveTable(state, action: PayloadAction<DiningTable>) {
      const incoming = action.payload
      const index = state.tables.findIndex((table) => table._id === incoming._id)
      if (index >= 0) state.tables[index] = { ...state.tables[index], ...incoming }
      else state.tables = [incoming, ...state.tables]
    },
    applyLiveTables(state, action: PayloadAction<DiningTable[]>) {
      state.tables = action.payload
    },
    removeLiveTable(state, action: PayloadAction<string>) {
      state.tables = state.tables.filter((table) => table._id !== action.payload)
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadCatalog.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(loadCatalog.fulfilled, (state, action) => {
        state.status = 'idle'
        state.categories = action.payload.categories
        state.menus = action.payload.menus
        state.tables = action.payload.tables
      })
      .addCase(loadCatalog.rejected, (state, action) => {
        state.status = 'idle'
        state.error = String(action.payload ?? translateCatalog('couldNotLoadMenu'))
      })
      .addCase(createCategory.pending, (state) => {
        markBusy(state)
      })
      .addCase(createCategory.fulfilled, (state, action) => {
        clearBusy(state)
        state.categories.unshift(action.payload)
      })
      .addCase(createCategory.rejected, (state, action) => {
        clearBusy(state)
        state.error = String(action.payload)
      })
      .addCase(saveCategory.pending, (state, action) => {
        markBusy(state, action.meta.arg.id)
      })
      .addCase(saveCategory.fulfilled, (state, action) => {
        clearBusy(state)
        state.categories = state.categories.map((item) =>
          item._id === action.payload._id ? action.payload : item,
        )
      })
      .addCase(saveCategory.rejected, (state, action) => {
        clearBusy(state)
        state.error = String(action.payload)
      })
      .addCase(removeCategory.pending, (state, action) => {
        markBusy(state, action.meta.arg)
      })
      .addCase(removeCategory.fulfilled, (state, action) => {
        clearBusy(state)
        state.categories = state.categories.filter((item) => item._id !== action.payload)
      })
      .addCase(removeCategory.rejected, (state, action) => {
        clearBusy(state)
        state.error = String(action.payload)
      })
      .addCase(createMenu.pending, (state) => {
        markBusy(state)
      })
      .addCase(createMenu.fulfilled, (state, action) => {
        clearBusy(state)
        state.menus.unshift(action.payload)
      })
      .addCase(createMenu.rejected, (state, action) => {
        clearBusy(state)
        state.error = String(action.payload)
      })
      .addCase(saveMenu.pending, (state, action) => {
        markBusy(state, action.meta.arg.id)
      })
      .addCase(saveMenu.fulfilled, (state, action) => {
        clearBusy(state)
        state.menus = state.menus.map((item) => (item._id === action.payload._id ? action.payload : item))
      })
      .addCase(saveMenu.rejected, (state, action) => {
        clearBusy(state)
        state.error = String(action.payload)
      })
      .addCase(removeMenu.pending, (state, action) => {
        markBusy(state, action.meta.arg)
      })
      .addCase(removeMenu.fulfilled, (state, action) => {
        clearBusy(state)
        state.menus = state.menus.filter((item) => item._id !== action.payload)
      })
      .addCase(removeMenu.rejected, (state, action) => {
        clearBusy(state)
        state.error = String(action.payload)
      })
      .addCase(createTable.pending, (state) => {
        markBusy(state)
      })
      .addCase(createTable.fulfilled, (state, action) => {
        clearBusy(state)
        state.tables.unshift(action.payload)
      })
      .addCase(createTable.rejected, (state, action) => {
        clearBusy(state)
        state.error = String(action.payload)
      })
      .addCase(saveTable.pending, (state, action) => {
        markBusy(state, action.meta.arg.id)
      })
      .addCase(saveTable.fulfilled, (state, action) => {
        clearBusy(state)
        state.tables = state.tables.map((item) => (item._id === action.payload._id ? action.payload : item))
      })
      .addCase(saveTable.rejected, (state, action) => {
        clearBusy(state)
        state.error = String(action.payload)
      })
      .addCase(removeTable.pending, (state, action) => {
        markBusy(state, action.meta.arg)
      })
      .addCase(removeTable.fulfilled, (state, action) => {
        clearBusy(state)
        state.tables = state.tables.filter((item) => item._id !== action.payload)
      })
      .addCase(removeTable.rejected, (state, action) => {
        clearBusy(state)
        state.error = String(action.payload)
      })
  },
})

export const { clearCatalogError, applyLiveTable, applyLiveTables, removeLiveTable } = catalogSlice.actions
export default catalogSlice.reducer
