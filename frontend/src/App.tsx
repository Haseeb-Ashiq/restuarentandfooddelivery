import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { GuestLayout, RequireArea, RequireGuest, RequireStaff, SiteLayout, StaffLayout } from './components/Layout'
import { useAppSelector } from './store/hooks'
import { OrderLive } from './components/OrderLive'
import { AccountPage, CustomerLoginPage, OrdersPage, RegisterPage } from './pages/AccountPages'
import { OrderDetailsPage } from './pages/OrderDetailsPage'
import { CartPage, CheckoutPage } from './pages/CartPages'
import { HomePage, MenuPage } from './pages/MenuPages'
import { CategoriesPage } from './pages/CategoriesPage'
import { MenuAdminPage } from './pages/MenuAdminPage'
import {
  DashboardPage,
  StaffLoginPage,
  StaffOrdersPage,
  TablesPage,
} from './pages/StaffPages'
import { StaffGuestsPage } from './pages/StaffGuestsPage'
import { StaffGuestProfilePage } from './pages/StaffGuestProfilePage'
import { ReportsPage } from './pages/ReportsPage'
import { StaffOrderDetailsPage } from './pages/StaffOrderDetailsPage'
import { StaffTicketPage } from './pages/StaffTicketPage'
import { TeamPage } from './pages/TeamPage'
import { TeamProfilePage } from './pages/TeamProfilePage'
import { GuestDashboardPage, GuestMessagesPage, GuestNotificationsPage, GuestProfilePage } from './pages/GuestPages'
import { StaffMessagesPage } from './pages/StaffMessagesPage'
import { DesignStudioPage } from './pages/DesignStudioPage'
import { DesignEditorPage } from './pages/DesignEditorPage'
import { MediaPage } from './pages/MediaPage'
import { SettingsPage } from './pages/SettingsPage'
import { HoursPage } from './pages/HoursPage'

function SignedInGuest({ to, children }: { to: string; children: ReactNode }) {
  const customer = useAppSelector((state) => state.auth.customer)
  if (customer?.token) return <Navigate to={to} replace />

  return children
}

function SignedInGuestOrder() {
  const customer = useAppSelector((state) => state.auth.customer)
  const { id } = useParams()
  if (customer?.token && id) return <Navigate to={`/guest/orders/${id}`} replace />
  return <OrderDetailsPage />
}

export default function App() {
  return (
    <>
    <OrderLive />
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="menu" element={<MenuPage />} />
        <Route path="hours" element={<HoursPage />} />
        <Route path="cart" element={<SignedInGuest to="/guest/cart"><CartPage /></SignedInGuest>} />
        <Route path="checkout" element={<SignedInGuest to="/guest/checkout"><CheckoutPage /></SignedInGuest>} />
        <Route path="orders" element={<SignedInGuest to="/guest/orders"><OrdersPage /></SignedInGuest>} />
        <Route path="orders/:id" element={<SignedInGuestOrder />} />
        <Route path="account" element={<SignedInGuest to="/guest/profile"><AccountPage /></SignedInGuest>} />
        <Route path="login" element={<CustomerLoginPage />} />
        <Route path="register" element={<RegisterPage />} />
      </Route>
      <Route
        path="guest"
        element={
          <RequireGuest>
            <GuestLayout />
          </RequireGuest>
        }
      >
        <Route index element={<GuestDashboardPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:id" element={<OrderDetailsPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="profile" element={<GuestProfilePage />} />
        <Route path="messages" element={<GuestMessagesPage />} />
        <Route path="notifications" element={<GuestNotificationsPage />} />
        <Route path="hours" element={<HoursPage framed={false} />} />
      </Route>
      <Route path="staff/login" element={<StaffLoginPage />} />
      <Route
        path="staff"
        element={
          <RequireStaff>
            <StaffLayout />
          </RequireStaff>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="ticket" element={<RequireArea area="ticket"><StaffTicketPage /></RequireArea>} />
        <Route path="categories" element={<RequireArea area="categories"><CategoriesPage /></RequireArea>} />
        <Route path="menu" element={<RequireArea area="menu"><MenuAdminPage /></RequireArea>} />
        <Route path="media" element={<RequireArea area="media"><MediaPage /></RequireArea>} />
        <Route path="designs" element={<RequireArea area="designs"><DesignStudioPage /></RequireArea>} />
        <Route path="designs/new" element={<RequireArea area="designs"><DesignEditorPage /></RequireArea>} />
        <Route path="designs/:id" element={<RequireArea area="designs"><DesignEditorPage /></RequireArea>} />
        <Route path="tables" element={<RequireArea area="tables"><TablesPage /></RequireArea>} />
        <Route path="orders" element={<RequireArea area="orders"><StaffOrdersPage /></RequireArea>} />
        <Route path="orders/:id" element={<RequireArea area="orders"><StaffOrderDetailsPage /></RequireArea>} />
        <Route path="customers" element={<RequireArea area="guests"><StaffGuestsPage /></RequireArea>} />
        <Route path="customers/:id" element={<RequireArea area="guestProfiles"><StaffGuestProfilePage /></RequireArea>} />
        <Route path="team" element={<RequireArea area="team"><TeamPage /></RequireArea>} />
        <Route path="team/:id" element={<RequireArea area="team"><TeamProfilePage /></RequireArea>} />
        <Route path="messages" element={<RequireArea area="messages"><StaffMessagesPage /></RequireArea>} />
        <Route path="reports" element={<RequireArea area="reports"><ReportsPage /></RequireArea>} />
        <Route path="hours" element={<HoursPage framed={false} />} />
        <Route path="settings" element={<RequireArea area="settings"><SettingsPage /></RequireArea>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}
