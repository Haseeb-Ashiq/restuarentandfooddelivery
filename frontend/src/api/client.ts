import axios from 'axios'

const STAFF_KEY = 'rf_staff'
const CUSTOMER_KEY = 'rf_customer'

function readToken(key: string) {
  const raw = localStorage.getItem(key)
  if (!raw) return ''
  try {
    return (JSON.parse(raw) as { token?: string }).token ?? ''
  } catch {
    localStorage.removeItem(key)
    return ''
  }
}

function usesCustomerAuth(url = '') {
  return (
    url.includes('/api/v1/customer/get-customer/') ||
    url.includes('/api/v1/customer/update-customer/') ||
    url.includes('/api/v1/customer/messages')
  )
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
})

api.interceptors.request.use((config) => {
  const token = usesCustomerAuth(config.url) ? readToken(CUSTOMER_KEY) : readToken(STAFF_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (typeof data === 'string' && data.trim()) return data
    if (data && typeof data === 'object' && 'message' in data) {
      return String((data as { message: unknown }).message)
    }
    if (!error.response) return 'Cannot reach the restaurant API. Start the backend on port 5000.'
    return error.message
  }
  if (error instanceof Error) return error.message
  return 'Something went wrong.'
}
