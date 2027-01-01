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
  'Only admin and manager can use media.': 'onlyAdminManagerMedia',
  'That image is still used by a dish, category, or design.': 'mediaStillInUse',
  'Choose images from the media library.': 'chooseMediaLibrary',
  'Add at least one photo from your computer or media.': 'addPhotoFromMedia',
  'Add a photo from your computer or media.': 'addCategoryPhoto',
  'Choose at least one image to upload.': 'chooseImageToUpload',
  'Only admin and manager can change settings.': 'onlyAdminManagerSettings',
  'Enter a restaurant or cafe name.': 'enterRestaurantName',
  'GST must be between 0 and 100.': 'gstRange',
  'Choose a valid theme color.': 'chooseThemeColor',
  'Choose a valid currency.': 'chooseCurrency',
  'Enter valid opening and closing times for each open day.': 'invalidHours',
  'Online delivery is closed right now.': 'deliveryClosed',
  'You do not have privilege for this action.': 'privilegeDenied',
  'Admin always keeps full access.': 'adminFullAccess',
  'Privileges apply to staff only.': 'privilegesStaffOnly',
  'Media not found.': 'mediaNotFound',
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
  'Choose cash on delivery or card payment.': 'deliveryNeedsPayment',
  'Choose cash on walk or card payment.': 'walkNeedsPayment',
  'Card payment is not configured.': 'couldNotStartPayment',
  'Complete the card payment before placing the order.': 'completeCardPayment',
  'This card payment was already used for an order.': 'paymentAlreadyUsed',
  'The card payment amount does not match this order.': 'paymentAmountMismatch',
  'Only a delivery boy can accept this order.': 'couldNotAcceptDelivery',
  'Another rider already accepted this delivery.': 'couldNotAcceptDelivery',
  'This delivery is not ready to accept yet.': 'couldNotAcceptDelivery',
  'Finish your current delivery before accepting another.': 'couldNotAcceptDelivery',
  'Accept this delivery before updating it.': 'couldNotUpdateOrder',
  'Delivery boys can only mark an order delivered or completed.': 'couldNotUpdateOrder',
  'Mark this delivery delivered after it is ready or dispatched.': 'couldNotUpdateOrder',
  'Mark this delivery delivered before completing it.': 'couldNotUpdateOrder',
  'Enter the guest delivery code before completing this order.': 'couldNotVerifyOtp',
  'Only the assigned delivery boy can enter the delivery code.': 'couldNotVerifyOtp',
  'Mark this delivery delivered before entering the guest code.': 'couldNotVerifyOtp',
  'No delivery code is waiting for this order.': 'couldNotVerifyOtp',
  'Enter the 6-digit delivery code from the guest.': 'couldNotVerifyOtp',
  'That delivery code does not match.': 'couldNotVerifyOtp',
  'This guest has no email for the delivery code.': 'couldNotUpdateOrder',
  'Delivery orders use pending, preparing, ready, dispatch, delivered, completed, or cancelled.': 'invalidOrderStatus',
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
  if (url.includes('/api/v1/payment/')) {
    return !window.location.pathname.startsWith('/staff')
  }
  return (
    url.includes('/api/v1/customer/get-customer/') ||
    url.includes('/api/v1/customer/update-customer/') ||
    url.includes('/api/v1/customer/messages') ||
    url.includes('/api/v1/customer/reviewbycusmter/')
  )
}

function isLoginRequest(url = '') {
  return url.includes('/api/v1/user/user-login') || url.includes('/api/v1/customer/customer-login')
}

function isStaffAuthFailure(error: unknown) {
  if (!axios.isAxiosError(error) || !error.response) return false
  const data = error.response.data
  const message =
    typeof data === 'string'
      ? data
      : data && typeof data === 'object' && 'message' in data
        ? String((data as { message: unknown }).message)
        : ''
  return (
    error.response.status === 401 ||
    message === 'Token has expired. Please log in again.' ||
    message === 'Token has expired' ||
    message === 'Invalid authentication token.' ||
    message === 'Internal server error during authentication.'
  )
}

async function clearExpiredStaffSession() {
  localStorage.removeItem(STAFF_KEY)
  const { store } = await import('../store')
  const { logoutStaff } = await import('../store/slices/authSlice')
  store.dispatch(logoutStaff())
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
})

api.interceptors.request.use((config) => {
  if (isLoginRequest(config.url)) return config
  const token = usesCustomerAuth(config.url) ? readToken(CUSTOMER_KEY) : readToken(STAFF_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const url = axios.isAxiosError(error) ? error.config?.url : ''
    if (!isLoginRequest(url) && !usesCustomerAuth(url) && isStaffAuthFailure(error)) {
      await clearExpiredStaffSession()
    }
    return Promise.reject(error)
  },
)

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
