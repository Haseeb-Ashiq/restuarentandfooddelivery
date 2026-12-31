import { api } from './client'
import type { Customer, GuestMessage, GuestMessageThread, StaffUser } from '../types'

function withoutSecrets<T extends { password?: string }>(user: T) {
  const copy = { ...user }
  delete copy.password
  return copy
}

export async function loginStaff(email: string, password: string) {
  const { data } = await api.post('/api/v1/user/user-login', { email, password })
  return withoutSecrets(data.data.user as StaffUser & { password?: string })
}

export async function registerStaff(body: {
  name: string
  email: string
  password: string
  role: string
  phone?: string
  image?: File | null
}) {
  const form = new FormData()
  form.append('name', body.name)
  form.append('email', body.email)
  form.append('password', body.password)
  form.append('role', body.role)
  if (body.phone) form.append('phone', body.phone)
  if (body.image) form.append('image', body.image)
  const { data } = await api.post('/api/v1/user/register', form)
  return withoutSecrets(data.data.user as StaffUser & { password?: string })
}

export async function fetchUsers() {
  const { data } = await api.get('/api/v1/user/get-users')
  return data.data.users as StaffUser[]
}

export async function savePrivileges(id: string, privileges: StaffUser['privileges']) {
  const { data } = await api.patch(`/api/v1/user/update-privileges/${id}`, { privileges })
  return data.data.user as StaffUser
}

export async function fetchUser(id: string) {
  const { data } = await api.get(`/api/v1/user/get-user/${id}`)
  const user = withoutSecrets(data.data.user as StaffUser & { password?: string; token?: string })
  delete user.token
  return user
}

export async function updateUser(id: string, body: Partial<StaffUser>, image?: File | null) {
  if (image) {
    const form = new FormData()
    if (body.name !== undefined) form.append('name', body.name)
    if (body.phone !== undefined) form.append('phone', body.phone ?? '')
    if (body.role !== undefined) form.append('role', body.role)
    if (body.email !== undefined) form.append('email', body.email)
    form.append('image', image)
    const { data } = await api.patch(`/api/v1/user/update-user/${id}`, form)
    return data.data.updatedUser as StaffUser
  }
  const { data } = await api.patch(`/api/v1/user/update-user/${id}`, body)
  return data.data.updatedUser as StaffUser
}

export async function deleteUser(id: string) {
  await api.delete(`/api/v1/user/delete-user/${id}`)
}

export async function loginCustomer(email: string, password: string) {
  const { data } = await api.post('/api/v1/customer/customer-login', { email, password })
  return withoutSecrets(data.data.user as Customer & { password?: string })
}

export async function registerCustomer(body: {
  name: string
  email: string
  password: string
  phone: string
}) {
  const { data } = await api.post('/api/v1/customer/register', body)
  return withoutSecrets(data.data.user as Customer & { password?: string })
}

export async function fetchCustomers() {
  const { data } = await api.get('/api/v1/customer/get-customers')
  return data.data.customers as Customer[]
}

export async function fetchCustomer(id: string) {
  const { data } = await api.get(`/api/v1/customer/get-customer/${id}`)
  return data.data.customer as Customer
}

export async function fetchStaffCustomer(id: string) {
  const { data } = await api.get(`/api/v1/customer/staff-customer/${id}`)
  return data.data.customer as Customer
}

export async function updateCustomer(
  id: string,
  body: { name?: string; phone?: string; email?: string; notes?: string },
  image?: File | null,
) {
  if (image) {
    const form = new FormData()
    if (body.name !== undefined) form.append('name', body.name)
    if (body.phone !== undefined) form.append('phone', body.phone)
    if (body.email !== undefined) form.append('email', body.email)
    if (body.notes !== undefined) form.append('notes', body.notes)
    form.append('image', image)
    const { data } = await api.patch(`/api/v1/customer/update-customer/${id}`, form)
    return data.data.updatedCustomer as Customer
  }
  const { data } = await api.patch(`/api/v1/customer/update-customer/${id}`, body)
  return data.data.updatedCustomer as Customer
}

export async function fetchGuestMessages() {
  const { data } = await api.get('/api/v1/customer/messages')
  return (data.data.messages ?? []) as GuestMessage[]
}

export async function sendGuestMessage(body: string) {
  const { data } = await api.post('/api/v1/customer/messages', { body })
  return data.data.message as GuestMessage
}

export async function fetchStaffMessageThreads() {
  const { data } = await api.get('/api/v1/customer/staff-messages')
  return (data.data.threads ?? []) as GuestMessageThread[]
}

export async function fetchStaffCustomerMessages(customerId: string) {
  const { data } = await api.get(`/api/v1/customer/staff-messages/${customerId}`)
  return data.data as { customer: Customer; messages: GuestMessage[] }
}

export async function replyStaffCustomerMessage(customerId: string, body: string) {
  const { data } = await api.post(`/api/v1/customer/staff-messages/${customerId}`, { body })
  return data.data.message as GuestMessage
}

export async function deleteCustomer(id: string) {
  await api.delete(`/api/v1/customer/delete-customer/${id}`)
}
