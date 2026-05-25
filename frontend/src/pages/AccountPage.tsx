import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

import { api, logout, persistUser } from '@/lib/api'
import type { UserProfile } from '@/types/models'

const genderLabels: Record<string, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
  undisclosed: 'Không muốn tiết lộ',
}

export default function AccountPage() {
  const navigate = useNavigate()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)

  // Form fields
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [gender, setGender] = useState('undisclosed')
  const [bio, setBio] = useState('')
  const [birthDate, setBirthDate] = useState('')

  useEffect(() => {
    async function fetchProfile() {
      try {
        const res = await api.get<UserProfile>('/auth/me')
        const u = res.data
        setUser(u)
        setFullName(u.fullName)
        setPhone(u.phone ?? '')
        setAddress(u.address ?? '')
        setGender(u.gender ?? 'undisclosed')
        setBio(u.bio ?? '')
        setBirthDate(u.birthDate ? u.birthDate.split('T')[0] : '')
      } catch {
        toast.error('Không thể tải thông tin tài khoản')
        navigate('/auth')
      } finally {
        setLoading(false)
      }
    }
    void fetchProfile()
  }, [navigate])

  async function handleSave() {
    setSaving(true)
    try {
      const payload: any = {
        fullName: fullName.trim(),
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
        gender,
        bio: bio.trim() || null,
        birthDate: birthDate || null,
      }

      const res = await api.patch<UserProfile>('/auth/me', payload)
      const updated = res.data
      setUser(updated)
      persistUser(updated)
      setEditing(false)
      toast.success('Cập nhật thành công!')
    } catch {
      toast.error('Cập nhật thất bại, vui lòng thử lại.')
    } finally {
      setSaving(false)
    }
  }

  function handleLogout() {
    logout()
    toast.success('Đã đăng xuất')
    navigate('/')
    window.location.reload()
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-3xl py-10 text-center">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-[var(--brand)] border-t-transparent" />
        <p className="mt-3 text-sm text-[var(--muted)]">Đang tải...</p>
      </section>
    )
  }

  if (!user) return null

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm transition focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/20 disabled:bg-slate-50 disabled:text-slate-500'

  return (
    <section className="mx-auto max-w-3xl space-y-6 py-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">Tài khoản của tôi</h1>
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-red-500 transition hover:bg-red-50"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 102 0V4a1 1 0 00-1-1zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" clipRule="evenodd" />
          </svg>
          Đăng xuất
        </button>
      </div>

      {/* Profile Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
        {/* Avatar + Name header */}
        <div className="flex items-center gap-5 border-b border-dashed border-slate-200 pb-6">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[var(--brand)] to-orange-400 text-3xl font-black text-white shadow-lg">
            {user.fullName[0].toUpperCase()}
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold text-slate-800">{user.fullName}</h2>
            <p className="text-sm text-[var(--muted)]">{user.email}</p>
            <span className="mt-1 inline-block rounded-full bg-orange-100 px-3 py-0.5 text-xs font-semibold text-[var(--brand)]">
              {user.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
            </span>
          </div>
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="shrink-0 rounded-xl border border-[var(--brand)] px-4 py-2 text-sm font-bold text-[var(--brand)] transition hover:bg-orange-50"
            >
              Chỉnh sửa
            </button>
          )}
        </div>

        {/* Profile Fields */}
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Họ và tên <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={!editing}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Email</label>
            <input
              type="email"
              value={user.email}
              disabled
              className={inputClass + ' cursor-not-allowed'}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Số điện thoại</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={!editing}
              placeholder="0912 345 678"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Giới tính</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              disabled={!editing}
              className={inputClass}
            >
              {Object.entries(genderLabels).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Ngày sinh</label>
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              disabled={!editing}
              className={inputClass}
            />
          </div>
        </div>

        <div className="mt-5">
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Địa chỉ</label>
          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            disabled={!editing}
            rows={2}
            placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
            className={inputClass + ' resize-none'}
          />
        </div>

        <div className="mt-5">
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            Giới thiệu bản thân <span className="text-xs font-normal text-slate-400">(không bắt buộc)</span>
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            disabled={!editing}
            rows={2}
            placeholder="Đôi nét về bạn..."
            className={inputClass + ' resize-none'}
          />
        </div>

        {/* Action Buttons */}
        {editing && (
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={handleSave}
              disabled={saving || !fullName.trim()}
              className="rounded-xl bg-[var(--brand)] px-6 py-3 text-sm font-bold text-white shadow-md transition-all hover:shadow-lg active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Đang lưu...
                </span>
              ) : (
                'Lưu thay đổi'
              )}
            </button>
            <button
              onClick={() => {
                setEditing(false)
                // Reset form to original values
                setFullName(user.fullName)
                setPhone(user.phone ?? '')
                setAddress(user.address ?? '')
                setGender(user.gender ?? 'undisclosed')
                setBio(user.bio ?? '')
                setBirthDate(user.birthDate ? user.birthDate.split('T')[0] : '')
              }}
              className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Hủy
            </button>
          </div>
        )}
      </div>

      {/* Quick Links */}
      <div className="grid gap-4 sm:grid-cols-2">
        <button
          onClick={() => navigate('/orders')}
          className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:shadow-md"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-500">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <div>
            <p className="font-bold text-slate-800">Đơn hàng của tôi</p>
            <p className="text-sm text-[var(--muted)]">Theo dõi và quản lý đơn hàng</p>
          </div>
        </button>

        <button
          onClick={() => navigate('/cart')}
          className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:shadow-md"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-[var(--brand)]">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" />
            </svg>
          </div>
          <div>
            <p className="font-bold text-slate-800">Giỏ hàng</p>
            <p className="text-sm text-[var(--muted)]">Xem giỏ hàng và tiến hành thanh toán</p>
          </div>
        </button>
      </div>
    </section>
  )
}
