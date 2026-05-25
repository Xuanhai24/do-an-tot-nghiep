import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, persistToken, persistUser, getGuestCartItems, mergeGuestCartToServer } from '@/lib/api'
import type { UserProfile } from '@/types/models'

type LoginResponse = { token: string; user: UserProfile }

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setLoading(true)
      setError('')
      const response = await api.post<LoginResponse>('/auth/login', {
        email,
        password,
      })
      persistToken(response.data.token)
      persistUser(response.data.user)
      if (getGuestCartItems().length > 0) {
        await mergeGuestCartToServer()
      }
      window.location.href = '/' // Refresh the app state
    } catch (err: any) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-200px)] items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 bg-white p-10 rounded-2xl shadow-xl border border-gray-100">
        <div>
          <h2 className="mt-2 text-center text-3xl font-extrabold text-gray-900 tracking-tight">Đăng nhập</h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Chưa có tài khoản?{' '}
            <Link to="/register" className="font-semibold text-[var(--brand)] hover:text-orange-500 transition">
              Đăng ký ngay
            </Link>
          </p>
        </div>
        
        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm text-center border border-red-100">
            {error}
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleLogin}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email <span className="text-red-500">*</span></label>
              <input
                type="email"
                required
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 outline-none transition"
                placeholder="developer@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                 <label className="block text-sm font-medium text-gray-700">Mật khẩu <span className="text-red-500">*</span></label>
                 <Link to="/forgot-password" className="text-xs font-semibold text-[var(--brand)] hover:text-orange-500">Quên mật khẩu?</Link>
              </div>
              <input
                type="password"
                required
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 outline-none transition"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative flex w-full justify-center rounded-xl border border-transparent bg-[var(--brand)] px-4 py-3.5 text-sm font-bold text-white hover:bg-[var(--brand-hover)] transition-all shadow-md active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? 'Đang xử lý...' : 'ĐĂNG NHẬP'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
