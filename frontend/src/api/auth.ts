import { api } from './client'
import type { Customer, StaffUser } from '../types'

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
}) {
  const { data } = await api.post('/api/v1/user/register', body)
  return withoutSecrets(data.data.user as StaffUser & { password?: string })
}

export async function fetchUsers() {
  const { data } = await api.get('/api/v1/user/get-users')
  return data.data.users as StaffUser[]
}

export async function updateUser(id: string, body: Partial<StaffUser>) {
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

export async function deleteCustomer(id: string) {
  await api.delete(`/api/v1/customer/delete-customer/${id}`)
}
