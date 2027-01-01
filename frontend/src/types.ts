export type StaffRole = 'admin' | 'manager' | 'waiter' | 'cashier' | 'deliveryboy' | 'customer'

export type OrderType = 'dine-in' | 'takeaway' | 'delivery'

export type PaymentMethod = 'cod' | 'cash' | 'jazzcash' | 'stripe'

export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'dispatch'
  | 'delivered'
  | 'completed'
  | 'cancelled'

export type TableStatus = 'available' | 'occupied' | 'reserved' | 'out_of_service'

export type PrivilegeAction = 'view' | 'create' | 'edit' | 'delete'

export type ModulePrivileges = Record<PrivilegeAction, boolean>

export type UserPrivileges = Record<string, ModulePrivileges>

export interface StaffUser {
  _id: string
  name: string
  email: string
  role: StaffRole
  phone?: string
  image?: { name?: string; url?: string }
  isActive?: boolean
  token?: string
  createdAt?: string
  privileges?: UserPrivileges
}

export interface Customer {
  _id: string
  name: string
  phone?: string
  email?: string
  loyaltyPoints?: number
  notes?: string
  image?: { name?: string; url?: string }
  token?: string
  createdAt?: string
  updatedAt?: string
}

export interface GuestMessage {
  _id: string
  customer: string
  body: string
  from: 'guest' | 'house'
  staff?: string
  staffName?: string
  staffRole?: string
  createdAt?: string
}

export interface GuestMessageThread {
  customerId: string
  name?: string
  email?: string
  phone?: string
  image?: { name?: string; url?: string }
  lastMessage?: string
  lastFrom?: 'guest' | 'house'
  lastAt?: string
  count?: number
}

export interface GuestNotification {
  id: string
  orderId: string
  orderNumber: string
  status: string
  title: string
  body: string
  at: string
  read: boolean
}

export interface Category {
  _id: string
  name: string
  description?: string
  image?: { name?: string; url?: string }
  isActive?: boolean
  createdAt?: string
}

export interface MenuReview {
  _id?: string
  review?: string
  rating?: string | number
  customer?: string | { _id?: string; name?: string }
}

export interface MenuItem {
  _id: string
  name: string
  category: string | { _id: string; name?: string }
  description?: string
  price: number
  discount?: number
  discountDurationMinutes?: number
  discountStartsAt?: string | null
  discountEndsAt?: string | null
  images?: string[]
  isAvailable?: boolean
  isFeatured?: boolean
  preparationTimeMinutes?: number
  review?: MenuReview[]
  createdAt?: string
}

export interface DiningTable {
  _id: string
  tableNumber: string
  capacity: number
  status: TableStatus
  createdAt?: string
}

export interface OrderLine {
  menuItem: string
  name: string
  unitPrice: number
  quantity: number
  subtotal?: number
  specialInstructions?: string
}

export interface DeliveryAddress {
  line1: string
  area?: string
  city: string
  notes?: string
}

export interface Order {
  _id: string
  orderNumber: string
  customer?: string | { _id?: string; name?: string; email?: string }
  table?: string | { _id?: string; tableNumber?: string; capacity?: number }
  orderType: OrderType
  guestName?: string
  guestPhone?: string
  deliveryAddress?: DeliveryAddress
  paymentMethod?: PaymentMethod
  paymentStatus?: 'unpaid' | 'paid'
  stripePaymentIntentId?: string
  deliveryBoy?: string | { _id?: string; name?: string; phone?: string; role?: string }
  deliveryOfferedAt?: string
  deliveryAcceptedAt?: string
  deliveryOtpVerified?: boolean
  deliveryOtpSentAt?: string
  items: OrderLine[]
  subtotal: number
  status: OrderStatus
  statusHistory?: { status: OrderStatus; at?: string }[]
  cancelReason?: string
  createdAt?: string
  updatedAt?: string
}

export interface Pagination {
  totalOrders: number
  totalPages: number
  currentPage: number
  limit: number
}

export interface SalesPoint {
  label: string
  revenue: number
  orders: number
  hour?: number
  day?: number
  year?: number
  month?: number
}

export interface MonthChart {
  year: number
  month: number
  label: string
  revenue: number
  orders: number
  dailySales: SalesPoint[]
  statusBreakdown: { status: OrderStatus; orders: number }[]
  typeBreakdown: { orderType: OrderType; orders: number }[]
}

export interface SalesStats {
  revenue: {
    today: number
    month: number
    total: number
    todayOrders: number
    monthOrders: number
    totalOrders: number
  }
  todaySales: SalesPoint[]
  monthSales: SalesPoint[]
  statusBreakdown: { status: OrderStatus; orders: number }[]
  typeBreakdown: { orderType: OrderType; orders: number }[]
}

export interface SalesReport {
  from: string
  to: string
  revenue: number
  orders: number
  monthSales: SalesPoint[]
  monthCharts: MonthChart[]
  statusBreakdown: { status: OrderStatus; orders: number }[]
  typeBreakdown: { orderType: OrderType; orders: number }[]
}

export interface Design {
  _id: string
  name: string
  kind: 'menu' | 'offer'
  width: number
  height: number
  canvasJson: string
  preview?: string
  createdAt?: string
  updatedAt?: string
}

export type HouseCurrency = 'USD' | 'PKR' | 'SAR'

export interface HouseDayHours {
  day: number
  closed: boolean
  open: string
  close: string
}

export interface HouseSettings {
  name: string
  logoUrl: string
  gst: number
  address: string
  themeColor: string
  currency: HouseCurrency
  hours: HouseDayHours[]
}

export interface CartItem {
  menuItem: string
  name: string
  unitPrice: number
  quantity: number
  image?: string
  specialInstructions?: string
}
