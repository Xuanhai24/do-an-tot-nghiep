import { Route, Routes } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'

import MainLayout from '@/components/MainLayout'
import ProtectedRoute from '@/components/ProtectedRoute'
import AboutPage from '@/pages/AboutPage'
import AccountPage from '@/pages/AccountPage'
import LoginPage from '@/pages/LoginPage'
import RegisterPage from '@/pages/RegisterPage'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage'
import AdminLayout from '@/components/AdminLayout'
import AdminDashboardPage from '@/pages/AdminDashboardPage'
import AdminOrdersPage from '@/pages/AdminOrdersPage'
import AdminProductsPage from '@/pages/AdminProductsPage'
import AdminRatingsPage from '@/pages/AdminRatingsPage'
import AdminProductFormPage from '@/pages/AdminProductFormPage'
import AdminUsersPage from '@/pages/AdminUsersPage'
import AdminCategoriesPage from '@/pages/AdminCategoriesPage'
import AdminShippingConfigPage from '@/pages/AdminShippingConfigPage'
import AdminSupportPage from '@/pages/AdminSupportPage'
import AdminSupportCenterPage from '@/pages/AdminSupportCenterPage'
import CartPage from '@/pages/CartPage'
import CheckoutPage from '@/pages/CheckoutPage'
import ContactPage from '@/pages/ContactPage'
import FaqPage from '@/pages/FaqPage'
import HomePage from '@/pages/HomePage'
import NotFoundPage from '@/pages/NotFoundPage'
import OrderDetailPage from '@/pages/OrderDetailPage'
import OrdersPage from '@/pages/OrdersPage'
import ProductDetailPage from '@/pages/ProductDetailPage'
import WishlistPage from '@/pages/WishlistPage'
import PrivacyPolicyPage from '@/pages/PrivacyPolicyPage'
import ProductsPage from '@/pages/ProductsPage'
import ReturnPolicyPage from '@/pages/ReturnPolicyPage'
import ShippingPolicyPage from '@/pages/ShippingPolicyPage'
import TermsPage from '@/pages/TermsPage'
import BenchmarkPage from '@/pages/BenchmarkPage'

export default function App() {
  return (
    <>
      <Toaster position="top-right" />
      <Routes>
        {/* Main Storefront Layout */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route
            path="/cart"
            element={<CartPage />}
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <ProtectedRoute>
                <OrderDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <AccountPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wishlist"
            element={
              <ProtectedRoute>
                <WishlistPage />
              </ProtectedRoute>
            }
          />
          
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/terms" element={<TermsPage />} />
           <Route path="/benchmark" element={<BenchmarkPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/shipping-policy" element={<ShippingPolicyPage />} />
          <Route path="/return-policy" element={<ReturnPolicyPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Admin Dashboard Layout */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute requireAdmin>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="ratings" element={<AdminRatingsPage />} />
          <Route path="products/new" element={<AdminProductFormPage />} />
          <Route path="products/:id/edit" element={<AdminProductFormPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="support" element={<AdminSupportPage />} />
          <Route path="support-center" element={<AdminSupportCenterPage />} />
          <Route path="shipping-config" element={<AdminShippingConfigPage />} />
        </Route>
      </Routes>
    </>
  )
}
