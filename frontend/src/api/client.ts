import axios from 'axios'
import { dictionaries, type MessageKey } from '../i18n/messages'
import { readStoredLanguage } from '../i18n/LanguageContext'

function translateClient(key: MessageKey) {
  return dictionaries[readStoredLanguage()][key]
}

const apiErrorKeys: Record<string, MessageKey> = {
  'Please log in again.': 'pleaseLogInAgain',
  'Token has expired. Please log in again.': 'tokenExpired',
  'Token has expired': 'tokenExpired',
  'Invalid authentication token.': 'invalidAuthToken',
  'Internal server error during authentication.': 'authServerError',
  'Guest profile is no longer available.': 'guestProfileGone',
  'Email not valid.': 'emailNotValid',
  'Password not correct.': 'passwordNotCorrect',
  'Order not found.': 'orderNotFoundApi',
  'Guest not found.': 'guestNotFound',
  'Only staff can open a guest profile.': 'staffOnlyGuestProfile',
  'Only admin and manager can open a guest profile.': 'staffOnlyGuestProfile',
  'Menu not found.': 'menuNotFound',
  'Catagory not found.': 'categoryNotFound',
  'Category not found.': 'categoryNotFound',
  'User not found.': 'userNotFound',
  'Table not found.': 'tableNotFound',
  'That table is already booked.': 'tableAlreadyBooked',
  'Invalid order status.': 'invalidOrderStatus',
  'Only admin can view sales charts.': 'onlyAdminCharts',
  'Only admin can generate reports.': 'onlyAdminReports',
  'Choose a start date and an end date.': 'chooseDateRange',
  'The start date must be on or before the end date.': 'startBeforeEnd',
  'Only admin and manager can use guest messages.': 'onlyAdminManagerMessages',
  'Only admin and manager can use the design studio.': 'onlyAdminManagerDesigns',
  'Design not found.': 'designNotFound',
  'Name, size, and canvas data are required.': 'designSaveRequired',
  'You can only open your own guest profile.': 'ownProfileOnly',
  'You can only update your own guest profile.': 'updateOwnProfileOnly',
  'Write a message before sending.': 'writeMessageFirst',
  'Write a reply before sending.': 'writeReplyFirst',
  'Choose a valid table for this dine-in order.': 'chooseValidTable',
  'Add at least one dish before placing the order.': 'addDishBeforeOrder',
  'Sign in with a registered guest profile to place an online order.': 'signInToPlaceOnline',
  'Delivery orders need a name, phone, street address, and city.': 'deliveryNeedsAddress',
  'Choose cash on delivery or JazzCash / Mastercard.': 'deliveryNeedsPayment',
}

function translateApiText(text: string) {
  const key = apiErrorKeys[text.trim()]
  return key ? translateClient(key) : text
}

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
    url.includes('/api/v1/customer/messages') ||
    url.includes('/api/v1/customer/reviewbycusmter/')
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
    if (typeof data === 'string' && data.trim()) return translateApiText(data)
    if (data && typeof data === 'object' && 'message' in data) {
      return translateApiText(String((data as { message: unknown }).message))
    }
    if (!error.response) return translateClient('apiUnreachable')
    return translateApiText(error.message)
  }
  if (error instanceof Error) return translateApiText(error.message)
  return translateClient('somethingWrong')
}
