import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import Modal from '@/components/Modal'
import { api } from '@/lib/api'
import toast from 'react-hot-toast'
import { Plus, Edit2, Trash2, Search } from 'lucide-react'

type AdminCategory = {
  id: string
  name: string
  slug: string
  isActive: boolean
}

export default function AdminCategoriesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<AdminCategory | null>(null)
  const [categories, setCategories] = useState<AdminCategory[]>([])
  const [loading, setLoading] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '')
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') ?? '')

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api.get<AdminCategory[]>('/admin/categories', {
        params: {
          ...(searchQuery ? { q: searchQuery } : {}),
        },
      })
      setCategories(res.data)
    } catch {
      toast.error('Không thể tải danh sách danh mục')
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
    void fetchCategories()
  }, [fetchCategories])

  useEffect(() => {
    const nextParams: Record<string, string> = {}
    if (searchQuery) nextParams.q = searchQuery
    setSearchParams(nextParams, { replace: true })
  }, [searchQuery, setSearchParams])
  
  const handleOpenNew = () => {
    setEditingCat(null)
    setIsModalOpen(true)
  }
  
  const handleOpenEdit = (cat: AdminCategory) => {
    setEditingCat(cat)
    setIsModalOpen(true)
  }

  async function handleDeleteCategory(category: AdminCategory) {
    const confirmed = window.confirm(`Bạn có chắc muốn xóa danh mục "${category.name}"?`)
    if (!confirmed) return

    setDeletingId(category.id)
    try {
      await api.delete(`/admin/categories/${category.id}`)
      toast.success('Đã xóa danh mục')
      await fetchCategories()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Không thể xóa danh mục')
    } finally {
      setDeletingId(null)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const name = (form.elements.namedItem('name') as HTMLInputElement).value
    const slug = (form.elements.namedItem('slug') as HTMLInputElement).value

    setLoading(true)
    try {
      if (editingCat) {
        await api.patch(`/admin/categories/${editingCat.id}`, { name, slug })
        toast.success('Đã cập nhật danh mục')
      } else {
        await api.post('/admin/categories', { name, slug })
        toast.success('Đã tạo danh mục mới')
      }
      setIsModalOpen(false)
      void fetchCategories()
    } catch (err: any) {
       toast.error(err.response?.data?.message || 'Có lỗi xảy ra')
    } finally {
       setLoading(false)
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
               placeholder="Tìm theo tên, slug hoặc ID..."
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
             Thêm danh mục
           </button>
         </div>

         <p className="mb-4 text-xs text-[var(--muted)]">Hiển thị {categories.length} danh mục{searchQuery ? ` cho từ khóa "${searchQuery}"` : ''}.</p>

         <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm whitespace-nowrap">
               <thead>
                 <tr className="border-b border-gray-100 uppercase tracking-wider text-xs font-semibold text-gray-500">
                   <th className="px-4 py-3">Danh mục</th>
                   <th className="px-4 py-3 text-center">Trạng Thái</th>
                   <th className="px-4 py-3 text-right">Hành động</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-gray-50">
                 {categories.map((cat) => (
                   <tr key={cat.id} className="hover:bg-gray-50 transition-colors">
                     <td className="px-4 py-4">
                       <div>
                         <p className="font-medium text-gray-900">{cat.name}</p>
                         <p className="text-xs text-gray-500">{cat.slug}</p>
                       </div>
                     </td>
                     <td className="px-4 py-4 text-center">
                       <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-bold ${cat.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                         {cat.isActive ? 'ACTIVE' : 'INACTIVE'}
                       </span>
                     </td>
                     <td className="px-4 py-4 text-right space-x-3">
                       <button
                         onClick={() => handleOpenEdit(cat)}
                         className="inline-flex text-blue-500 hover:text-blue-700 transition"
                       >
                         <Edit2 size={18} />
                       </button>
                       <button
                         onClick={() => void handleDeleteCategory(cat)}
                         disabled={deletingId === cat.id}
                         className="inline-flex text-red-400 hover:text-red-600 transition disabled:opacity-50"
                         aria-label={deletingId === cat.id ? 'Đang xóa danh mục' : `Xóa danh mục ${cat.name}`}
                         title={deletingId === cat.id ? 'Đang xóa...' : 'Xóa'}
                       >
                         <Trash2 size={18} />
                       </button>
                     </td>
                   </tr>
                 ))}
                 {categories.length === 0 && (
                   <tr>
                     <td colSpan={3} className="px-4 py-8 text-center text-gray-500">
                       {searchQuery ? 'Không tìm thấy danh mục phù hợp.' : 'Chưa có danh mục nào.'}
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
        title={editingCat ? "Cập nhật Danh mục" : "Thêm Danh mục Mới"}
      >
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tên danh mục</label>
            <input 
              name="name"
              type="text" 
              defaultValue={editingCat?.name || ''}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition"
              placeholder="Ví dụ: Áo phông"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Slug đường dẫn</label>
            <input 
              name="slug"
              type="text" 
              defaultValue={editingCat?.slug || ''}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition"
              placeholder="vi-du-ao-phong"
              required
            />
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
              {editingCat ? "Lưu thay đổi" : "Tạo danh mục"}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  )
}
