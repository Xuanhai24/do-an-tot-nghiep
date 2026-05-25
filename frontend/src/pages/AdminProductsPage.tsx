import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Edit2, Trash2, Search } from 'lucide-react'
import { api } from '@/lib/api'
import type { Product } from '@/types/models'
import toast from 'react-hot-toast'

type AdminProductsResponse = {
  items: Product[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 10

export default function AdminProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const pageFromQuery = Number(searchParams.get('page') ?? '1')
  const initialPage = Number.isFinite(pageFromQuery) && pageFromQuery > 0 ? pageFromQuery : 1

  const [items, setItems] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '')
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') ?? '')
  const [page, setPage] = useState(initialPage)

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSearchQuery(searchInput.trim())
    }, 300)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [searchInput])

  async function loadProducts() {
    try {
      setLoading(true)
      const response = await api.get<AdminProductsResponse>('/products/admin/all', {
        params: {
          ...(searchQuery ? { q: searchQuery } : {}),
          page: currentPage,
          pageSize: PAGE_SIZE,
        },
      })
      setItems(response.data.items)
      setTotal(response.data.total)
      setMessage('')
    } catch {
      setMessage('Bạn cần tài khoản admin để quản trị sản phẩm.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadProducts()
  }, [searchQuery, currentPage])

  useEffect(() => {
    setPage(1)
  }, [searchQuery])

  useEffect(() => {
    const nextParams: Record<string, string> = {}
    if (searchQuery) nextParams.q = searchQuery
    if (currentPage > 1) nextParams.page = String(currentPage)
    setSearchParams(nextParams, { replace: true })
  }, [searchQuery, currentPage, setSearchParams])

  async function deleteProduct(id: string) {
    if (!window.confirm('Bạn có chắc chắn muốn xoá sản phẩm này?')) return
    
    try {
      const response = await api.delete<{ mode?: 'deleted' | 'archived'; message?: string }>(`/products/${id}`)

      if (response.data?.mode === 'archived') {
        toast.success(response.data.message ?? 'Sản phẩm đã được chuyển sang trạng thái ẩn.')
      } else {
        toast.success('Đã xóa sản phẩm.')
      }

      await loadProducts()
    } catch {
      toast.error('Không thể xóa sản phẩm.')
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
               placeholder="Tìm kiếm theo tên hoặc slug..."
               value={searchInput}
               onChange={(e) => setSearchInput(e.target.value)}
               className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] transition"
             />
           </div>
           <Link 
             to="/admin/products/new"
             className="inline-flex items-center justify-center gap-2 bg-[var(--brand)] text-white px-5 py-2.5 rounded-xl font-medium text-sm hover:bg-[var(--brand-hover)] transition-colors shadow-sm"
           >
             <Plus size={18} />
             Thêm sản phẩm mới
           </Link>
         </div>
          <p className="mb-4 text-xs text-[var(--muted)]">Hiển thị {items.length}/{total} sản phẩm ở trang hiện tại.</p>
         <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm whitespace-nowrap">
               <thead>
                 <tr className="border-b border-gray-100 uppercase tracking-wider text-xs font-semibold text-gray-500">
                   <th className="px-4 py-3">Sản phẩm</th>
                   <th className="px-4 py-3">Danh mục</th>
                   <th className="px-4 py-3 text-right">Giá bán</th>
                   <th className="px-4 py-3 text-center">Tồn kho</th>
                   <th className="px-4 py-3 text-center">Trạng thái</th>
                   <th className="px-4 py-3 text-right">Hành động</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-gray-50">
                 {items.map((item) => (
                   <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                     <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                           {item.imageUrl ? (
                             <img src={item.imageUrl} alt={item.name} className="w-10 h-10 rounded-md object-cover bg-gray-100 border border-gray-200" />
                           ) : (
                             <div className="w-10 h-10 rounded-md bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-400 text-xs">No IMG</div>
                           )}
                           <div>
                              <p className="font-medium text-gray-900">{item.name}</p>
                              <p className="text-xs text-gray-500">{item.slug}</p>
                           </div>
                        </div>
                     </td>
                     <td className="px-4 py-4 text-gray-600 capitalize">{item.category}</td>
                     <td className="px-4 py-4 text-right font-medium">{Number(item.price).toLocaleString('vi-VN')} đ</td>
                     <td className="px-4 py-4 text-center">
                        <span className={`px-2 py-1 rounded inline-flex text-xs font-bold ${item.stock > 10 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {item.stock}
                        </span>
                     </td>
                     <td className="px-4 py-4 text-center">
                        {item.isActive ? (
                          <span className="inline-flex items-center px-2 py-1 rounded bg-blue-100 text-blue-700 text-xs font-bold">HIỂN THỊ</span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-1 rounded bg-gray-100 text-gray-600 text-xs font-bold">ĐANG ẨN</span>
                        )}
                     </td>
                     <td className="px-4 py-4 text-right space-x-3">
                       <Link 
                         to={`/admin/products/${item.id}/edit`}
                         className="inline-flex text-blue-500 hover:text-blue-700 transition"
                       >
                         <Edit2 size={18} />
                       </Link>
                       <button
                         onClick={() => void deleteProduct(item.id)}
                         className="inline-flex text-red-400 hover:text-red-600 transition"
                       >
                         <Trash2 size={18} />
                       </button>
                     </td>
                   </tr>
                 ))}
                 {!loading && items.length === 0 && (
                   <tr>
                     <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                       Không tìm thấy sản phẩm nào.
                     </td>
                   </tr>
                 )}
                 {loading && (
                   <tr>
                     <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                       Đang tải dữ liệu sản phẩm...
                     </td>
                   </tr>
                 )}
               </tbody>
            </table>
         </div>

         <div className="mt-4 flex items-center justify-end gap-2">
           <button
             onClick={() => setPage((prev) => Math.max(1, prev - 1))}
             disabled={currentPage === 1 || loading}
             className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm disabled:opacity-60"
           >
             Trước
           </button>
           <span className="text-sm text-[var(--muted)]">
             Trang {currentPage}/{totalPages}
           </span>
           <button
             onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
             disabled={currentPage === totalPages || loading}
             className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm disabled:opacity-60"
           >
             Sau
           </button>
         </div>
      </div>

      {message && <p className="text-sm text-[var(--brand-strong)]">{message}</p>}
    </section>
  )
}
