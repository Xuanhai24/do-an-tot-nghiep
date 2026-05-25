import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import Modal from '@/components/Modal'
import { api } from '@/lib/api'
import toast from 'react-hot-toast'
import { Plus, Edit2, Trash2, Search } from 'lucide-react'

type AdminUser = {
  id: string
  fullName: string
  email: string
  role: 'admin' | 'customer'
}

export default function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '')
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') ?? '')
  const [formState, setFormState] = useState({
    fullName: '',
    email: '',
    role: 'customer' as 'admin' | 'customer',
  })

  const fetchUsers = useCallback(async () => {
    try {
      const res = await api.get<AdminUser[]>('/admin/users', {
        params: {
          ...(searchQuery ? { q: searchQuery } : {}),
        },
      })
      setUsers(res.data)
    } catch {
      toast.error('Không thể tải danh sách người dùng')
    }
  }, [searchQuery])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSearchQuery(searchInput.trim())
    }, 300)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [searchInput])

  useEffect(() => {
    void fetchUsers()
  }, [fetchUsers])

  function getApiErrorMessage(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'response' in error) {
      const response = (error as { response?: { data?: { message?: string } } }).response
      if (response?.data?.message) return response.data.message
    }
    return fallback
  }

  useEffect(() => {
    const nextParams: Record<string, string> = {}
    if (searchQuery) nextParams.q = searchQuery
    setSearchParams(nextParams, { replace: true })
  }, [searchQuery, setSearchParams])

  const handleOpenNew = () => {
    setEditingUser(null)
    setFormState({
      fullName: '',
      email: '',
      role: 'customer',
    })
    setIsModalOpen(true)
  }

  const handleOpenEdit = (user: AdminUser) => {
    setEditingUser(user)
    setFormState({
      fullName: user.fullName || '',
      email: user.email || '',
      role: user.role,
    })
    setIsModalOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const payload = {
      fullName: formState.fullName.trim(),
      email: formState.email.trim(),
      role: formState.role,
    }

    if (!editingUser) {
      toast.error('Chức năng tạo người dùng mới đang được hoàn thiện. Vui lòng sử dụng Đăng ký.')
      return
    }

    if (!payload.fullName || !payload.email) {
      toast.error('Vui lòng nhập đầy đủ tên và email')
      return
    }

    setLoading(true)
    try {
      await api.patch(`/admin/users/${editingUser.id}`, payload)
      toast.success('Đã cập nhật thông tin người dùng')
      setIsModalOpen(false)
      void fetchUsers()
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Cập nhật thất bại'))
    } finally {
      setLoading(false)
    }
  }

  async function handleDeleteUser(user: AdminUser) {
    const confirmed = window.confirm(`Bạn có chắc muốn xóa người dùng ${user.fullName}?`)
    if (!confirmed) return

    setDeletingId(user.id)
    try {
      await api.delete(`/admin/users/${user.id}`)
      toast.success('Đã xóa người dùng')
      void fetchUsers()
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Không thể xóa người dùng'))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="space-y-6">
      <div className="surface-card rounded-2xl p-6 shadow-sm border border-gray-100">
         <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
           <div className="relative w-full sm:max-w-md">
             <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
             <input
               type="text"
               placeholder="Tìm theo tên, email hoặc ID..."
               value={searchInput}
               onChange={(e) => setSearchInput(e.target.value)}
               className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] transition"
             />
           </div>
           <button
             onClick={handleOpenNew}
             className="inline-flex items-center justify-center gap-2 bg-[var(--brand)] text-white px-5 py-2.5 rounded-xl font-medium text-sm hover:bg-[var(--brand-hover)] transition-colors shadow-sm"
           >
             <Plus size={18} />
             Tạo người dùng
           </button>
         </div>

         <p className="mb-4 text-xs text-[var(--muted)]">Hiển thị {users.length} người dùng{searchQuery ? ` cho từ khóa "${searchQuery}"` : ''}.</p>

         <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm whitespace-nowrap">
               <thead>
                 <tr className="border-b border-gray-100 uppercase tracking-wider text-xs font-semibold text-gray-500">
                   <th className="px-4 py-3">User ID</th>
                   <th className="px-4 py-3">Tên</th>
                   <th className="px-4 py-3">Email</th>
                   <th className="px-4 py-3 text-center">Vai Trò</th>
                   <th className="px-4 py-3 text-right">Hành động</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-gray-50">
                 {users.map((user, index) => (
                   <tr key={user.id || index} className="hover:bg-gray-50 transition-colors">
                     <td className="px-4 py-4 text-gray-600">{index + 1}</td>
                     <td className="px-4 py-4 font-medium text-gray-900">{user.fullName || 'No Name'}</td>
                     <td className="px-4 py-4 text-gray-500">{user.email}</td>
                     <td className="px-4 py-4 text-center">
                       <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-bold ${user.role === 'admin' ? 'bg-orange-100 text-[var(--brand)]' : 'bg-gray-100 text-gray-600'}`}>
                         {user.role.toUpperCase()}
                       </span>
                     </td>
                     <td className="px-4 py-4 text-right space-x-3">
                       <button
                         onClick={() => handleOpenEdit(user)}
                         className="inline-flex text-blue-500 hover:text-blue-700 transition"
                         aria-label={`Sửa người dùng ${user.fullName || user.email}`}
                         title="Sửa"
                       >
                         <Edit2 size={18} />
                       </button>
                       <button
                         onClick={() => void handleDeleteUser(user)}
                         disabled={deletingId === user.id}
                         className="inline-flex text-red-400 hover:text-red-600 transition disabled:opacity-50"
                         aria-label={deletingId === user.id ? 'Đang xóa người dùng' : `Xóa người dùng ${user.fullName || user.email}`}
                         title={deletingId === user.id ? 'Đang xóa...' : 'Xóa'}
                       >
                         <Trash2 size={18} />
                       </button>
                     </td>
                   </tr>
                 ))}
                 {users.length === 0 && (
                   <tr>
                     <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                       {searchQuery ? 'Không tìm thấy người dùng phù hợp.' : 'Chưa có dữ liệu người dùng.'}
                     </td>
                   </tr>
                 )}
               </tbody>
            </table>
         </div>
      </div>

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editingUser ? "Cập nhật Người Dùng" : "Tạo Người Dùng Mới"}
      >
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tên khách hàng</label>
            <input 
              name="name"
              type="text" 
              value={formState.fullName}
              onChange={(e) => setFormState((prev) => ({ ...prev, fullName: e.target.value }))}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition disabled:bg-gray-100 disabled:text-gray-500"
              placeholder="Nguyễn Văn A"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Địa chỉ Email</label>
            <input 
              name="email"
              type="email" 
              value={formState.email}
              onChange={(e) => setFormState((prev) => ({ ...prev, email: e.target.value }))}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition disabled:bg-gray-100 disabled:text-gray-500"
              placeholder="email@example.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Vai trò</label>
            <select 
              name="role"
              value={formState.role}
              onChange={(e) => setFormState((prev) => ({ ...prev, role: e.target.value as 'admin' | 'customer' }))}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition bg-white"
            >
              <option value="customer">Customer</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="pt-4 flex gap-3 justify-end">
            <button 
              type="button" 
              disabled={loading}
              onClick={() => setIsModalOpen(false)}
              className="px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition"
            >
              Huỷ
            </button>
            <button 
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-[var(--brand)] text-white font-medium hover:bg-[var(--brand-hover)] transition disabled:opacity-50"
            >
              {editingUser ? "Lưu thay đổi" : "Tạo tài khoản"}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  )
}
