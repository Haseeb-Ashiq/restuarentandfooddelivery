import axios from 'axios'

const STAFF_KEY = 'rf_staff'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
})

api.interceptors.request.use((config) => {
  const raw = localStorage.getItem(STAFF_KEY)
  if (!raw) return config
  try {
    const token = (JSON.parse(raw) as { token?: string }).token
    if (token) config.headers.Authorization = `Bearer ${token}`
  } catch {
    localStorage.removeItem(STAFF_KEY)
  }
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
