import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import toast from 'react-hot-toast'

import Modal from '@/components/Modal'
import { api } from '@/lib/api'
import type {
  SupportCenterListResponse,
  SupportCenterRequest,
  SupportCenterRequestStatus,
} from '@/types/models'

const statusOptions: Array<{ value: SupportCenterRequestStatus; label: string }> = [
  { value: 'open', label: 'Mới' },
  { value: 'in_progress', label: 'Đang xử lý' },
  { value: 'resolved', label: 'Đã xử lý' },
  { value: 'closed', label: 'Đã đóng' },
]

const statusClassMap: Record<SupportCenterRequestStatus, string> = {
  open: 'bg-amber-100 text-amber-700',
  in_progress: 'bg-blue-100 text-blue-700',
  resolved: 'bg-green-100 text-green-700',
  closed: 'bg-slate-200 text-slate-700',
}

const statusLabelMap: Record<SupportCenterRequestStatus, string> = {
  open: 'Mới',
  in_progress: 'Đang xử lý',
  resolved: 'Đã xử lý',
  closed: 'Đã đóng',
}

export default function AdminSupportCenterPage() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | SupportCenterRequestStatus>('all')
  const [items, setItems] = useState<SupportCenterRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [selectedItem, setSelectedItem] = useState<SupportCenterRequest | null>(null)
  const [noteInput, setNoteInput] = useState('')
  const [saving, setSaving] = useState(false)

  const pageSize = 10
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.min(page, totalPages)

  useEffect(() => {
    const id = window.setTimeout(() => {
      setSearch(searchInput.trim())
    }, 350)

    return () => {
      window.clearTimeout(id)
    }
  }, [searchInput])

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter])

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true)
      const response = await api.get<SupportCenterListResponse>('/admin/support-center/requests', {
        params: {
          ...(search ? { q: search } : {}),
          ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
          page: currentPage,
          pageSize,
        },
      })

      setItems(response.data.items)
      setTotal(response.data.total)
    } catch {
      setMessage('Không thể tải danh sách yêu cầu hỗ trợ.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, currentPage])

  useEffect(() => {
    void loadRequests()
  }, [loadRequests])

  useEffect(() => {
    if (!selectedItem) {
      setNoteInput('')
      return
    }
    setNoteInput(selectedItem.adminNote ?? '')
  }, [selectedItem])

  const selectedStatus = useMemo(
    () => selectedItem?.status ?? 'open',
    [selectedItem],
  )

  async function saveSupportRequest(status: SupportCenterRequestStatus, adminNote: string) {
    if (!selectedItem) return

    try {
      setSaving(true)
      const response = await api.patch<SupportCenterRequest>(
        `/admin/support-center/requests/${selectedItem.id}`,
        {
          status,
          adminNote,
        },
      )

      const updated = response.data
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      setSelectedItem(null)
      setNoteInput('')
      toast.success(`Đã cập nhật ${updated.ticketCode}`)
    } catch {
      toast.error('Không thể cập nhật yêu cầu hỗ trợ.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-5">
      <div className="surface-card rounded-2xl border border-gray-100 p-5 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Tìm theo mã, tên, email, số điện thoại"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-10 pr-3 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as 'all' | SupportCenterRequestStatus)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Tất cả trạng thái</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              setSearchInput('')
              setSearch('')
              setStatusFilter('all')
            }}
            className="rounded-lg bg-neutral-900 px-3 py-2 text-sm font-semibold text-white"
          >
            Xóa bộ lọc
          </button>
        </div>
      </div>

      <div className="surface-card rounded-2xl border border-gray-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500">
                <th className="px-4 py-3">Mã hỗ trợ</th>
                <th className="px-4 py-3">Khách hàng</th>
                <th className="px-4 py-3">Chủ đề</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Tạo lúc</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{item.ticketCode}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{item.fullName}</p>
                    <p className="text-xs text-slate-500">{item.email}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{item.topic}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded px-2 py-1 text-xs font-semibold ${statusClassMap[item.status]}`}>
                      {statusLabelMap[item.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{new Date(item.createdAt).toLocaleString('vi-VN')}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setSelectedItem(item)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
                    >
                      Xem / Cập nhật
                    </button>
                  </td>
                </tr>
              ))}

              {loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Đang tải dữ liệu...
                  </td>
                </tr>
              )}

              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Không có yêu cầu hỗ trợ nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-end gap-2 p-4">
          <button
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm disabled:opacity-60"
          >
            Trước
          </button>
          <span className="text-sm text-[var(--muted)]">
            Trang {currentPage}/{totalPages}
          </span>
          <button
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm disabled:opacity-60"
          >
            Sau
          </button>
        </div>
      </div>

      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem ? `Yêu cầu ${selectedItem.ticketCode}` : 'Yêu cầu hỗ trợ'}
        maxWidth="max-w-2xl"
      >
        {selectedItem && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs uppercase text-slate-500">Khách hàng</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{selectedItem.fullName}</p>
                <p className="text-xs text-slate-600">{selectedItem.email}</p>
                <p className="text-xs text-slate-600">{selectedItem.phone}</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs uppercase text-slate-500">Thông tin</p>
                <p className="mt-1 text-sm text-slate-700">Chủ đề: <strong>{selectedItem.topic}</strong></p>
                <p className="text-sm text-slate-700">Mã đơn: <strong>{selectedItem.orderCode || 'Không có'}</strong></p>
                <p className="text-xs text-slate-500">{new Date(selectedItem.createdAt).toLocaleString('vi-VN')}</p>
              </div>
            </div>

            <div>
              <p className="mb-1 text-sm font-semibold text-slate-700">Nội dung yêu cầu</p>
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 whitespace-pre-wrap">
                {selectedItem.message}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">Trạng thái</label>
                <select
                  value={selectedStatus}
                  onChange={(event) => {
                    const nextStatus = event.target.value as SupportCenterRequestStatus
                    if (selectedItem) {
                      setSelectedItem({ ...selectedItem, status: nextStatus })
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">Ghi chú nội bộ</label>
                <textarea
                  rows={3}
                  value={noteInput}
                  onChange={(event) => setNoteInput(event.target.value)}
                  className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  placeholder="Ghi chú xử lý cho team..."
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setSelectedItem(null)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                Đóng
              </button>
              <button
                onClick={() => void saveSupportRequest(selectedStatus, noteInput)}
                disabled={saving}
                className="rounded-lg bg-[var(--brand)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Đang lưu...' : 'Lưu cập nhật'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {message && <p className="text-sm text-[var(--brand-strong)]">{message}</p>}
    </section>
  )
}
