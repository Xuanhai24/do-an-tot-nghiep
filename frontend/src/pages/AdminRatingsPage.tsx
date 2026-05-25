import { useCallback, useEffect, useMemo, useState } from 'react'
import { MessageSquare, Search, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

import { api } from '@/lib/api'
import Modal from '@/components/Modal'
import type { AdminRating, AdminRatingsResponse } from '@/types/models'

const PAGE_SIZE = 10

export default function AdminRatingsPage() {
  const [items, setItems] = useState<AdminRating[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [ratingFilter, setRatingFilter] = useState<'all' | '1' | '2' | '3' | '4' | '5'>('all')
  const [page, setPage] = useState(1)
  const [replyTarget, setReplyTarget] = useState<AdminRating | null>(null)
  const [replyDraft, setReplyDraft] = useState('')
  const [savingReply, setSavingReply] = useState(false)
  const [moderatingId, setModeratingId] = useState<string | null>(null)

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

  useEffect(() => {
    setPage(1)
  }, [searchQuery, ratingFilter])

  const loadRatings = useCallback(async () => {
    try {
      setLoading(true)
      const response = await api.get<AdminRatingsResponse>('/admin/ratings', {
        params: {
          ...(searchQuery ? { q: searchQuery } : {}),
          ...(ratingFilter !== 'all' ? { rating: Number(ratingFilter) } : {}),
          page: currentPage,
          pageSize: PAGE_SIZE,
        },
      })

      setItems(response.data.items)
      setTotal(response.data.total)
    } catch {
      toast.error('Không thể tải danh sách đánh giá.')
    } finally {
      setLoading(false)
    }
  }, [searchQuery, ratingFilter, currentPage])

  useEffect(() => {
    void loadRatings()
  }, [loadRatings])

  async function deleteRating(id: string) {
    if (!window.confirm('Bạn có chắc muốn xóa đánh giá này?')) return

    try {
      await api.delete(`/ratings/${id}`)
      toast.success('Đã xóa đánh giá.')
      await loadRatings()
    } catch {
      toast.error('Không thể xóa đánh giá.')
    }
  }

  function openReplyModal(item: AdminRating) {
    setReplyTarget(item)
    setReplyDraft(item.adminReply ?? '')
  }

  async function saveReply() {
    if (!replyTarget) return

    try {
      setSavingReply(true)
      await api.patch(`/admin/ratings/${replyTarget.id}/reply`, {
        reply: replyDraft,
      })

      toast.success(replyDraft.trim() ? 'Đã lưu phản hồi đánh giá.' : 'Đã xóa phản hồi đánh giá.')
      setReplyTarget(null)
      setReplyDraft('')
      await loadRatings()
    } catch {
      toast.error('Không thể lưu phản hồi đánh giá.')
    } finally {
      setSavingReply(false)
    }
  }

  async function updateModerationStatus(ratingId: string, status: 'pending' | 'approved' | 'rejected') {
    try {
      setModeratingId(ratingId)
      await api.patch(`/admin/ratings/${ratingId}/moderation`, { status })
      const statusText =
        status === 'approved' ? 'đã duyệt' : status === 'rejected' ? 'đã từ chối' : 'chờ duyệt'
      toast.success(`Đánh giá #${ratingId} ${statusText}.`)
      await loadRatings()
    } catch {
      toast.error('Không thể cập nhật trạng thái duyệt bình luận.')
    } finally {
      setModeratingId(null)
    }
  }

  function getModerationBadge(status?: 'pending' | 'approved' | 'rejected') {
    if (status === 'approved') {
      return {
        label: 'Đã duyệt',
        className: 'bg-emerald-100 text-emerald-700',
      }
    }

    if (status === 'rejected') {
      return {
        label: 'Từ chối',
        className: 'bg-rose-100 text-rose-700',
      }
    }

    return {
      label: 'Chờ duyệt',
      className: 'bg-amber-100 text-amber-700',
    }
  }

  const summaryText = useMemo(() => `Hiển thị ${items.length}/${total} đánh giá ở trang hiện tại.`, [items.length, total])

  return (
    <section className="h-[calc(100vh-8rem)] min-h-[620px] min-w-0 max-w-full overflow-x-hidden overflow-y-hidden">
      <div className="surface-card flex h-full min-h-0 min-w-0 max-w-full flex-col overflow-x-hidden rounded-2xl border border-gray-100 p-6 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1fr_180px_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Tìm theo sản phẩm, khách hàng, email hoặc nội dung"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-10 pr-3 text-sm"
            />
          </div>

          <select
            value={ratingFilter}
            onChange={(event) => setRatingFilter(event.target.value as typeof ratingFilter)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Tất cả số sao</option>
            <option value="5">5 sao</option>
            <option value="4">4 sao</option>
            <option value="3">3 sao</option>
            <option value="2">2 sao</option>
            <option value="1">1 sao</option>
          </select>

          <button
            onClick={() => {
              setSearchInput('')
              setSearchQuery('')
              setRatingFilter('all')
            }}
            className="rounded-lg bg-neutral-900 px-3 py-2 text-sm font-semibold text-white"
          >
            Xóa bộ lọc
          </button>
        </div>

        <p className="mt-3 text-xs text-[var(--muted)]">{summaryText}</p>

        <div className="mt-4 min-h-0 w-full max-w-full flex-1 overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
          <table className="min-w-[1080px] w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500">
                <th className="px-4 py-3">Đánh giá</th>
                <th className="px-4 py-3">Sản phẩm</th>
                <th className="px-4 py-3">Khách hàng</th>
                <th className="px-4 py-3">Hình ảnh</th>
                <th className="px-4 py-3 text-right">Ngày tạo</th>
                <th className="px-4 py-3 text-right">Hành động</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-50">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 align-top">
                    {(() => {
                      const moderationBadge = getModerationBadge(item.moderationStatus)
                      return (
                        <span className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold ${moderationBadge.className}`}>
                          {moderationBadge.label}
                        </span>
                      )
                    })()}
                    <p className="font-semibold text-amber-500">{'★'.repeat(item.rating)}{'☆'.repeat(5 - item.rating)}</p>
                    <p
                      className="mt-1 max-w-[280px] line-clamp-2 whitespace-normal text-sm leading-5 text-slate-700"
                      title={item.comment || 'Không có nội dung đánh giá.'}
                    >
                      {item.comment || 'Không có nội dung đánh giá.'}
                    </p>
                    {item.adminReply && (
                      <div className="mt-2 max-w-[280px] rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                          Phản hồi shop{item.adminResponder ? ` · ${item.adminResponder}` : ''}
                        </p>
                        <p
                          className="mt-0.5 line-clamp-1 whitespace-normal text-xs text-emerald-800"
                          title={item.adminReply}
                        >
                          {item.adminReply}
                        </p>
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-slate-900">{item.product.name}</p>
                    <p className="text-xs text-slate-500">/{item.product.slug}</p>
                  </td>

                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-slate-900">{item.user.fullName}</p>
                    <p className="text-xs text-slate-500">{item.user.email}</p>
                  </td>

                  <td className="px-4 py-3 align-top">
                    {item.images.length === 0 ? (
                      <span className="text-xs text-slate-400">Không có ảnh</span>
                    ) : (
                      <div className="flex gap-2">
                        {item.images.slice(0, 3).map((image) => (
                          <img
                            key={image.id}
                            src={image.url}
                            alt="rating"
                            className="h-10 w-10 rounded-md border border-slate-200 object-cover"
                          />
                        ))}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3 text-right text-xs text-slate-500 align-top">
                    {new Date(item.createdAt).toLocaleString('vi-VN')}
                  </td>

                  <td className="px-4 py-3 text-right align-top">
                    <div className="inline-flex flex-wrap justify-end gap-2">
                      <button
                        onClick={() => void updateModerationStatus(item.id, 'approved')}
                        disabled={moderatingId === item.id || item.moderationStatus === 'approved'}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                      >
                        Duyệt
                      </button>
                      <button
                        onClick={() => void updateModerationStatus(item.id, 'rejected')}
                        disabled={moderatingId === item.id || item.moderationStatus === 'rejected'}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                      >
                        Từ chối
                      </button>
                      <button
                        onClick={() => void updateModerationStatus(item.id, 'pending')}
                        disabled={moderatingId === item.id || item.moderationStatus === 'pending'}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        Chờ duyệt
                      </button>
                      <button
                        onClick={() => openReplyModal(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <MessageSquare size={14} /> {item.adminReply ? 'Sửa trả lời' : 'Trả lời'}
                      </button>
                      <button
                        onClick={() => void deleteRating(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-100"
                      >
                        <Trash2 size={14} /> Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Đang tải đánh giá...
                  </td>
                </tr>
              )}

              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Chưa có đánh giá nào.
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
          <span className="text-sm text-[var(--muted)]">Trang {currentPage}/{totalPages}</span>
          <button
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages || loading}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm disabled:opacity-60"
          >
            Sau
          </button>
        </div>
      </div>

      <Modal
        isOpen={Boolean(replyTarget)}
        onClose={() => {
          if (savingReply) return
          setReplyTarget(null)
          setReplyDraft('')
        }}
        title={replyTarget ? `Phản hồi đánh giá #${replyTarget.id}` : 'Phản hồi đánh giá'}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          {replyTarget && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">Khách hàng: <span className="font-semibold text-slate-700">{replyTarget.user.fullName}</span></p>
              <p className="mt-1 text-xs text-slate-500">Sản phẩm: <span className="font-semibold text-slate-700">{replyTarget.product.name}</span></p>
              <p className="mt-2 text-sm text-slate-700">{replyTarget.comment || 'Không có nội dung đánh giá.'}</p>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Nội dung phản hồi</label>
            <textarea
              value={replyDraft}
              onChange={(event) => setReplyDraft(event.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Nhập nội dung phản hồi cho khách hàng..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)]"
            />
            <p className="mt-1 text-xs text-slate-400">Để trống và bấm Lưu để xóa phản hồi hiện tại.</p>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={savingReply}
              onClick={() => {
                setReplyTarget(null)
                setReplyDraft('')
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={savingReply}
              onClick={() => void saveReply()}
              className="rounded-lg bg-[var(--brand)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingReply ? 'Đang lưu...' : 'Lưu phản hồi'}
            </button>
          </div>
        </div>
      </Modal>
    </section>
  )
}
