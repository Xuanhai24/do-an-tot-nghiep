import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Folders,
  Package,
  MessageSquareQuote,
  ShoppingCart,
  Headset,
  CircleHelp,
  Truck,
  LogOut,
  ChevronLeft,
  Settings
} from 'lucide-react'
import { getStoredUser, logout } from '@/lib/api'

const navigationItems = [
  { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { name: 'Quản lý người dùng', href: '/admin/users', icon: Users },
  { name: 'Quản lý danh mục', href: '/admin/categories', icon: Folders },
  { name: 'Quản lý sản phẩm', href: '/admin/products', icon: Package },
  { name: 'Quản lý đánh giá', href: '/admin/ratings', icon: MessageSquareQuote },
  { name: 'Quản lý đơn hàng', href: '/admin/orders', icon: ShoppingCart },
  { name: 'Hỗ trợ khách hàng', href: '/admin/support', icon: Headset },
  { name: 'Trung tâm hỗ trợ', href: '/admin/support-center', icon: CircleHelp },
  { name: 'Cấu hình vận chuyển', href: '/admin/shipping-config', icon: Truck },
]

export default function AdminLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const user = getStoredUser()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col fixed inset-y-0 z-10 shadow-sm">
        <div className="h-16 flex items-center px-6 border-b border-gray-100">
          <Link to="/" className="flex items-center gap-2 group">
             <ChevronLeft size={20} className="text-gray-400 group-hover:text-[var(--brand)] transition-colors"/>
             <span className="font-bold text-xl text-[var(--brand)] tracking-tight">CRAZYBONE</span>
          </Link>
        </div>

        <div className="flex-1 py-6 overflow-y-auto">
          <nav className="px-3 space-y-1">
            {navigationItems.map((item) => {
              const isActive = location.pathname === item.href
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={`flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-orange-50 text-[var(--brand)]'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <item.icon
                    className={`mr-3 h-5 w-5 ${isActive ? 'text-[var(--brand)]' : 'text-gray-400'}`}
                  />
                  {item.name}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-gray-100">
           <div className="flex items-center gap-3 px-2 py-2 mb-2">
             <div className="w-8 h-8 rounded-full bg-orange-100 text-[var(--brand)] flex items-center justify-center font-bold text-sm">
               {user?.fullName?.[0]?.toUpperCase() || 'A'}
             </div>
             <div className="flex-1 overflow-hidden">
                <p className="text-sm font-semibold text-gray-900 truncate">{user?.fullName || 'Admin'}</p>
                <p className="text-xs text-gray-500 truncate">{user?.email}</p>
             </div>
           </div>
           
           <button
             onClick={handleLogout}
             className="w-full flex items-center px-3 py-2 text-sm font-medium text-red-600 rounded-lg hover:bg-red-50 transition-colors"
           >
             <LogOut className="mr-3 h-5 w-5 opacity-80" />
             Đăng xuất
           </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 ml-64 flex flex-col min-h-screen">
        <header className="h-16 bg-white border-b border-gray-100 flex items-center px-8 shadow-sm justify-between sticky top-0 z-10">
          <h1 className="text-lg font-bold text-gray-800">
            {navigationItems.find(i => i.href === location.pathname)?.name || 'Admin Panel'}
          </h1>
          <div className="flex items-center gap-4 text-gray-500">
             <button className="hover:text-[var(--brand)] transition"><Settings size={20} /></button>
          </div>
        </header>
        <div className="flex-1 p-8 overflow-x-hidden">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
