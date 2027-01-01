import { api } from './client'
import type { LibraryItem, MediaSource } from '../lib/mediaLibrary'
import type { Category, Design, DiningTable, HouseSettings, MenuItem, Order, OrderType, Pagination, PaymentMethod, SalesReport, SalesStats } from '../types'

type MediaRecord = {
  _id: string
  name: string
  url: string
  source?: MediaSource
  createdAt?: string
}

function toLibraryItem(row: MediaRecord): LibraryItem {
  return {
    id: row._id,
    name: row.name,
    url: row.url,
    source: row.source ?? 'upload',
    createdAt: row.createdAt,
  }
}

export async function fetchCategories() {
  const { data } = await api.get('/api/v1/catagory/get-catagories')
  return (data.data.catagories ?? []) as Category[]
}

export async function addCategory(input: {
  name: string
  description: string
  image?: File | null
  mediaUrl?: string
  mediaName?: string
}) {
  const body = new FormData()
  body.append('name', input.name)
  body.append('description', input.description)
  if (input.image) body.append('image', input.image)
  if (input.mediaUrl) {
    body.append('mediaUrl', input.mediaUrl)
    if (input.mediaName) body.append('mediaName', input.mediaName)
  }
  const { data } = await api.post('/api/v1/catagory/add-catagory', body)
  return data.data.catagory as Category
}

export async function updateCategory(
  id: string,
  body: Partial<Category>,
  image?: File | null,
  media?: { url?: string; name?: string },
) {
  if (image || media?.url) {
    const form = new FormData()
    if (body.name !== undefined) form.append('name', body.name)
    if (body.description !== undefined) form.append('description', body.description)
    if (image) form.append('image', image)
    if (media?.url) {
      form.append('mediaUrl', media.url)
      if (media.name) form.append('mediaName', media.name)
    }
    const { data } = await api.patch(`/api/v1/catagory/update-catagory/${id}`, form)
    return data.data.updatedCatagory as Category
  }
  const { data } = await api.patch(`/api/v1/catagory/update-catagory/${id}`, body)
  return data.data.updatedCatagory as Category
}

export async function deleteCategory(id: string) {
  await api.delete(`/api/v1/catagory/delete-catagory/${id}`)
}

export async function fetchMenus() {
  const { data } = await api.get('/api/v1/menu/get-menues')
  return (data.data.menues ?? []) as MenuItem[]
}

export async function addMenu(input: {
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
}) {
  const body = new FormData()
  body.append('name', input.name)
  body.append('description', input.description)
  body.append('catagory', input.categoryId)
  body.append('price', String(input.price))
  body.append('discount', String(input.discount ?? 0))
  body.append('discountDurationMinutes', String(input.discountDurationMinutes ?? 0))
  if (input.discountStartsAt) body.append('discountStartsAt', input.discountStartsAt)
  if (input.discountEndsAt) body.append('discountEndsAt', input.discountEndsAt)
  input.images?.forEach((file) => body.append('image', file))
  input.mediaUrls?.forEach((url) => body.append('mediaUrls', url))
  const { data } = await api.post('/api/v1/menu/add-menu', body)
  return data.data.menu as MenuItem
}

export async function updateMenu(
  id: string,
  body: Partial<MenuItem>,
  images?: File[],
  mediaUrls?: string[],
) {
  if ((images && images.length > 0) || (mediaUrls && mediaUrls.length > 0)) {
    const form = new FormData()
    if (body.name !== undefined) form.append('name', body.name)
    if (body.description !== undefined) form.append('description', body.description ?? '')
    if (body.price !== undefined) form.append('price', String(body.price))
    if (body.discount !== undefined) form.append('discount', String(body.discount))
    if (body.discountDurationMinutes !== undefined) form.append('discountDurationMinutes', String(body.discountDurationMinutes))
    if (body.discountStartsAt !== undefined) form.append('discountStartsAt', body.discountStartsAt ?? '')
    if (body.discountEndsAt !== undefined) form.append('discountEndsAt', body.discountEndsAt ?? '')
    const category = typeof body.category === 'string' ? body.category : body.category?._id
    if (category) form.append('category', category)
    images?.forEach((file) => form.append('image', file))
    mediaUrls?.forEach((url) => form.append('mediaUrls', url))
    const { data } = await api.patch(`/api/v1/menu/update-menu/${id}`, form)
    return data.data.updatedMenu as MenuItem
  }
  const { data } = await api.patch(`/api/v1/menu/update-menu/${id}`, body)
  return data.data.updatedMenu as MenuItem
}

export async function deleteMenu(id: string) {
  await api.delete(`/api/v1/menu/delete-menu/${id}`)
}

export async function reviewMenuItem(id: string, input: { review: string; rating: string; customerId: string }) {
  const { data } = await api.patch(`/api/v1/customer/reviewbycusmter/${id}`, input)
  return data.updatedMenu as MenuItem
}

export async function fetchTables() {
  const { data } = await api.get('/api/v1/table/get-tables')
  return (data.data.tables ?? []) as DiningTable[]
}

export async function addTable(capacity: number) {
  const { data } = await api.post('/api/v1/table/add-table', { capacity })
  return data.data.table as DiningTable
}

export async function updateTable(id: string, body: Partial<DiningTable>) {
  const { data } = await api.patch(`/api/v1/table/update-table/${id}`, body)
  return data.data.updatedTable as DiningTable
}

export async function deleteTable(id: string) {
  await api.delete(`/api/v1/table/delete-table/${id}`)
}

export async function fetchOrders(
  page = 1,
  limit = 10,
  filters?: { q?: string; status?: string; date?: string; customer?: string; tzOffset?: number },
) {
  const { data } = await api.get('/api/v1/order/get-orders', {
    params: {
      page,
      limit,
      ...(filters?.q ? { q: filters.q } : {}),
      ...(filters?.status ? { status: filters.status } : {}),
      ...(filters?.customer ? { customer: filters.customer } : {}),
      ...(filters?.date ? { date: filters.date, tzOffset: filters.tzOffset ?? new Date().getTimezoneOffset() } : {}),
    },
  })
  return data.data as { orders: Order[]; pagination: Pagination }
}

export async function fetchAllCustomerOrders(customerId: string) {
  const limit = 50
  const first = await fetchOrders(1, limit, { customer: customerId })
  const orders = [...first.orders]
  for (let page = 2; page <= first.pagination.totalPages; page += 1) {
    const next = await fetchOrders(page, limit, { customer: customerId })
    orders.push(...next.orders)
  }
  return { orders, totalOrders: first.pagination.totalOrders }
}

export async function fetchSalesStats() {
  const { data } = await api.get('/api/v1/order/sales-stats', {
    params: { tzOffset: new Date().getTimezoneOffset() },
  })
  return data.data as SalesStats
}

export async function fetchSalesReport(from: string, to: string) {
  const { data } = await api.get('/api/v1/order/sales-report', {
    params: { from, to, tzOffset: new Date().getTimezoneOffset() },
  })
  return data.data as SalesReport
}

export async function fetchOrder(id: string) {
  const { data } = await api.get(`/api/v1/order/get-order/${id}`)
  return data.data.order as Order
}

export async function updateOrderStatus(id: string, status: Order['status'], cancelReason?: string) {
  const { data } = await api.patch(`/api/v1/order/update-status/${id}`, { status, cancelReason })
  return data.data.order as Order
}

export async function acceptDelivery(id: string) {
  const { data } = await api.patch(`/api/v1/order/accept-delivery/${id}`)
  return data.data.order as Order
}

export async function verifyDeliveryOtp(id: string, otp: string) {
  const { data } = await api.patch(`/api/v1/order/verify-delivery-otp/${id}`, { otp })
  return data.data.order as Order
}

export async function placeOrder(input: {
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
}) {
  const { data } = await api.post('/api/v1/order/add-order', input)

  return data.data.order as Order
}

export async function fetchDesigns() {
  const { data } = await api.get('/api/v1/design/get-designs')
  return (data.data.designs ?? []) as Design[]
}

export async function fetchDesign(id: string) {
  const { data } = await api.get(`/api/v1/design/get-design/${id}`)
  return data.data.design as Design
}

export async function saveDesign(input: {
  id?: string
  name: string
  kind: Design['kind']
  width: number
  height: number
  canvasJson: string
  preview: Blob
}) {
  const body = new FormData()
  body.append('name', input.name)
  body.append('kind', input.kind)
  body.append('width', String(input.width))
  body.append('height', String(input.height))
  body.append('canvasJson', input.canvasJson)
  body.append('preview', input.preview, `${input.name || 'design'}.png`)
  if (input.id) {
    const { data } = await api.patch(`/api/v1/design/update-design/${input.id}`, body)
    return data.data.design as Design
  }
  const { data } = await api.post('/api/v1/design/add-design', body)
  return data.data.design as Design
}

export async function deleteDesign(id: string) {
  await api.delete(`/api/v1/design/delete-design/${id}`)
}

export async function fetchMedia() {
  const { data } = await api.get('/api/v1/media/get-media')
  return ((data.data.media ?? []) as MediaRecord[]).map(toLibraryItem)
}

export async function uploadMedia(files: File[]) {
  const body = new FormData()
  files.forEach((file) => body.append('image', file))
  const { data } = await api.post('/api/v1/media/upload-media', body)
  return ((data.data.media ?? []) as MediaRecord[]).map(toLibraryItem)
}

export async function deleteMedia(id: string) {
  await api.delete(`/api/v1/media/delete-media/${id}`)
}

export async function fetchSettings() {
  const { data } = await api.get('/api/v1/settings/get-settings')
  return data.data.settings as HouseSettings
}

export async function saveSettings(body: HouseSettings) {
  const { data } = await api.patch('/api/v1/settings/update-settings', body)
  return data.data.settings as HouseSettings
}
