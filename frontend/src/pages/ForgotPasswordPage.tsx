import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '@/lib/api'
import toast from 'react-hot-toast'

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) {
      setError('Vui lòng nhập email.')
      return
    }

    try {
      setLoading(true)
      setError('')
      await api.post('/auth/send-otp', { email, type: 'forgot_password' })
      setStep(2)
      toast.success('Đã gửi mã OTP đến email của bạn!')
    } catch (err: any) {
      setError(err.response?.data?.message || 'Có lỗi xảy ra. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault()
    if (otp.length !== 6) {
      setError('Mã OTP phải gồm 6 chữ số.')
      return
    }
    setError('')
    setStep(3)
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 6) {
      setError('Mật khẩu mới phải từ 6 ký tự trở lên.')
      return
    }

    try {
      setLoading(true)
      setError('')
      const res = await api.post('/auth/reset-password', {
        email,
        otp,
        newPassword
      })
      toast.success(res.data.message || 'Khôi phục mật khẩu thành công!')
      navigate('/login')
    } catch (err: any) {
      setError(err.response?.data?.message || 'Khôi phục thất bại.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-200px)] items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 bg-white p-10 rounded-2xl shadow-xl border border-gray-100">
        <div>
          <h2 className="mt-2 text-center text-3xl font-extrabold text-gray-900 tracking-tight">Quên mật khẩu</h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Nhớ ra mật khẩu rồi?{' '}
            <Link to="/login" className="font-semibold text-[var(--brand)] hover:text-orange-500 transition">
              Đăng nhập ngay
            </Link>
          </p>
        </div>
        
        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm text-center border border-red-100">
             {error}
          </div>
        )}

        {step === 1 && (
          <form className="mt-8 space-y-6" onSubmit={handleSendOtp}>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nhập tài khoản Email <span className="text-red-500">*</span></label>
                <input
                  type="email"
                  required
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 outline-none transition"
                  placeholder="developer@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="group relative flex w-full justify-center rounded-xl border border-transparent bg-[var(--brand)] px-4 py-3.5 text-sm font-bold text-white hover:bg-[var(--brand-hover)] transition-all shadow-md active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {loading ? 'Đang gửi mã...' : 'GỬI MÃ OTP'}
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form className="mt-8 space-y-6" onSubmit={handleVerifyOtp}>
            <div className="bg-orange-50 p-4 rounded-xl border border-orange-100 mb-6">
               <p className="text-sm text-orange-800 text-center">
                 Mã xác thực (OTP) đã được gửi tới email <b>{email}</b>. Bấm kiểm tra hòm thư của bạn!
               </p>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 text-center">Nhập mã OTP <span className="text-red-500">*</span></label>
              <input
                type="text"
                required
                maxLength={6}
                className="w-full text-center tracking-[0.5em] font-mono text-2xl rounded-xl border border-gray-300 px-4 py-3 focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 outline-none transition"
                placeholder="------"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3.5 text-sm font-bold text-gray-700 hover:bg-gray-50 transition-all active:scale-[0.98]"
              >
                QUAY LẠI
              </button>
              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="flex-1 rounded-xl border border-transparent bg-[var(--brand)] px-4 py-3.5 text-sm font-bold text-white hover:bg-[var(--brand-hover)] transition-all shadow-md active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
              >
                TIẾP TỤC
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form className="mt-8 space-y-6" onSubmit={handleResetPassword}>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu mới <span className="text-red-500">*</span></label>
                <input
                  type="password"
                  required
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 outline-none transition"
                  placeholder="Từ 6 ký tự trở lên"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3.5 text-sm font-bold text-gray-700 hover:bg-gray-50 transition-all active:scale-[0.98]"
              >
                QUAY LẠI
              </button>
              <button
                type="submit"
                disabled={loading || newPassword.length < 6}
                className="flex-1 rounded-xl border border-transparent bg-[var(--brand)] px-4 py-3.5 text-sm font-bold text-white hover:bg-[var(--brand-hover)] transition-all shadow-md active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {loading ? 'Đang xử lý...' : 'ĐỔI MẬT KHẨU'}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  )
}
