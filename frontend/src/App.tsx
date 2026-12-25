import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireArea, RequireStaff, SiteLayout, StaffLayout } from './components/Layout'
import { OrderLive } from './components/OrderLive'
import { AccountPage, CustomerLoginPage, OrdersPage, RegisterPage } from './pages/AccountPages'
import { OrderDetailsPage } from './pages/OrderDetailsPage'
import { CartPage, CheckoutPage } from './pages/CartPages'
import { HomePage, MenuPage } from './pages/MenuPages'
import { CategoriesPage } from './pages/CategoriesPage'
import { MenuAdminPage } from './pages/MenuAdminPage'
import {
  CustomersPage,
  DashboardPage,
  StaffLoginPage,
  StaffOrdersPage,
  TablesPage,
} from './pages/StaffPages'
import { ReportsPage } from './pages/ReportsPage'
import { StaffOrderDetailsPage } from './pages/StaffOrderDetailsPage'
import { StaffTicketPage } from './pages/StaffTicketPage'
import { TeamPage } from './pages/TeamPage'
import { TeamProfilePage } from './pages/TeamProfilePage'

export default function App() {
  return (
    <>
    <OrderLive />
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="menu" element={<MenuPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:id" element={<OrderDetailsPage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="login" element={<CustomerLoginPage />} />
        <Route path="register" element={<RegisterPage />} />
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
        <Route path="tables" element={<RequireArea area="tables"><TablesPage /></RequireArea>} />
        <Route path="orders" element={<RequireArea area="orders"><StaffOrdersPage /></RequireArea>} />
        <Route path="orders/:id" element={<RequireArea area="orders"><StaffOrderDetailsPage /></RequireArea>} />
        <Route path="customers" element={<RequireArea area="guests"><CustomersPage /></RequireArea>} />
        <Route path="team" element={<RequireArea area="team"><TeamPage /></RequireArea>} />
        <Route path="team/:id" element={<RequireArea area="team"><TeamProfilePage /></RequireArea>} />
        <Route path="reports" element={<RequireArea area="reports"><ReportsPage /></RequireArea>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}
