import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Eye, Search } from 'lucide-react'
import axios from 'axios'

import { api } from '@/lib/api'
import Modal from '@/components/Modal'
import type { AdminOrder, AdminOrdersResponse, Order } from '@/types/models'

const statusOptions: Order['status'][] = ['pending', 'paid', 'shipping', 'completed', 'cancelled']

const allowedStatusTransitions: Record<Order['status'], Order['status'][]> = {
  pending: ['paid', 'shipping', 'cancelled'],
  paid: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: ['pending', 'paid', 'shipping', 'cancelled'],
  cancelled: [],
}

function formatVnd(price: string): string {
  const parsed = Number(price)
  if (Number.isNaN(parsed)) return price
  return `${parsed.toLocaleString('vi-VN')} VND`
}

const statusLabelMap: Record<Order['status'], string> = {
  pending: 'CHỜ XỬ LÝ',
  paid: 'ĐÃ THANH TOÁN',
  shipping: 'ĐANG GIAO',
  completed: 'HOÀN THÀNH',
  cancelled: 'ĐÃ HỦY',
}

const statusSelectLabelMap: Record<Order['status'], string> = {
  pending: 'Chờ xử lý',
  paid: 'Đã thanh toán',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
}

const statusBadgeClassMap: Record<Order['status'], string> = {
  pending: 'bg-amber-100 text-amber-700',
  paid: 'bg-blue-100 text-blue-700',
  shipping: 'bg-indigo-100 text-indigo-700',
  completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
}

function getAvailableStatusOptions(currentStatus: Order['status']): Order['status'][] {
  return [currentStatus, ...allowedStatusTransitions[currentStatus]]
}

function getPaymentStatusText(status: string): string {
  if (status === 'paid') return 'Đã thanh toán'
  if (status === 'failed') return 'Thanh toán lỗi'
  return 'Chưa thanh toán'
}

function getPaymentMethodText(method: Order['paymentMethod']): string {
  if (method === 'cod') return 'COD'
  return 'VNPay'
}

function getProductImageUrl(product: AdminOrder['items'][number]['product']): string | null {
  if (product.images && product.images.length > 0) {
    const defaultImage = product.images.find((image) => image.isDefault)
    return defaultImage?.url ?? product.images[0].url
  }

  return product.imageUrl ?? null
}

export default function AdminOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  const statusQuery = searchParams.get('status')
  const initialStatusFilter: 'all' | Order['status'] =
    statusQuery && statusOptions.includes(statusQuery as Order['status'])
      ? (statusQuery as Order['status'])
      : 'all'
  const initialPage = Number(searchParams.get('page') ?? '1')

  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '')
  const [search, setSearch] = useState(searchParams.get('q') ?? '')
  const [statusFilter, setStatusFilter] = useState<'all' | Order['status']>(initialStatusFilter)
  const [page, setPage] = useState(Number.isFinite(initialPage) && initialPage > 0 ? initialPage : 1)
  const [pendingConfirmation, setPendingConfirmation] = useState<{
    orderId: string
    currentStatus: Order['status']
    nextStatus: Order['status']
    reason: 'critical' | 'completedOverride'
  } | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null)

  const pageSize = 8
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.min(page, totalPages)

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSearch(searchInput.trim())
    }, 350)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [searchInput])

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true)
      const response = await api.get<AdminOrdersResponse>('/orders/all', {
        params: {
          ...(search.trim() ? { q: search.trim() } : {}),
          ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
          page: currentPage,
          pageSize,
        },
      })
      setOrders(response.data.items)
      setTotal(response.data.total)
    } catch {
      setMessage('Không thể tải danh sách đơn hàng. Kiểm tra quyền admin.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, currentPage])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter])

  useEffect(() => {
    const nextParams: Record<string, string> = {}
    if (search) nextParams.q = search
    if (statusFilter !== 'all') nextParams.status = statusFilter
    if (currentPage > 1) nextParams.page = String(currentPage)

    setSearchParams(nextParams, { replace: true })
  }, [search, statusFilter, currentPage, setSearchParams])

  async function updateStatus(orderId: string, status: Order['status']) {
    try {
      setUpdatingId(orderId)
      await api.patch(`/orders/${orderId}/status`, { status })
      setMessage(`Đã cập nhật trạng thái đơn #${orderId}`)
      await loadOrders()
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        const apiMessage = error.response?.data?.message
        if (apiMessage) {
          setMessage(apiMessage)
          return
        }
      }

      setMessage('Không thể cập nhật trạng thái. Kiểm tra rule chuyển trạng thái.')
    } finally {
      setUpdatingId(null)
    }
  }

  function renderOrderAddress(address: string) {
    const rows = address
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    if (rows.length === 0) {
      return <p className="text-sm text-slate-500">Không có địa chỉ giao hàng</p>
    }

    return (
      <div className="space-y-1">
        {rows.map((line, index) => (
          <p key={`${line}-${index}`} className="text-sm text-slate-700">
            {line}
          </p>
        ))}
      </div>
    )
  }

  return (
    <section className="space-y-6">
      <div className="surface-card rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Tìm theo mã đơn, tên hoặc email khách hàng"
              className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 py-2 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as 'all' | Order['status'])}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Tất cả trạng thái</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {statusSelectLabelMap[status]}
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
        <p className="mt-3 text-xs text-[var(--muted)]">
          Hiển thị {orders.length}/{total} đơn trong trang hiện tại.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr className="border-b border-gray-100 uppercase tracking-wider text-xs font-semibold text-gray-500">
                <th className="px-4 py-3">Đơn hàng</th>
                <th className="px-4 py-3">Khách hàng</th>
                <th className="px-4 py-3 text-right">Tổng tiền</th>
                <th className="px-4 py-3">Thanh toán</th>
                <th className="px-4 py-3 text-center">Trạng thái</th>
                <th className="px-4 py-3 text-center">Chi tiết</th>
                <th className="px-4 py-3 text-right">Cập nhật</th>
                <th className="px-4 py-3 text-right">Ngày tạo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-4">
                    <p className="font-semibold text-gray-900">Đơn #{order.id}</p>
                    <p className="text-xs text-gray-500">{order.items.length} sản phẩm</p>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-medium text-gray-900">{order.user.fullName}</p>
                    <p className="text-xs text-gray-500">{order.user.email}</p>
                  </td>
                  <td className="px-4 py-4 text-right font-medium">{formatVnd(order.totalAmount)}</td>
                  <td className="px-4 py-4">
                    <p className="font-medium text-gray-700">{getPaymentMethodText(order.paymentMethod)}</p>
                    <p className="text-xs text-gray-500">{getPaymentStatusText(order.paymentStatus)}</p>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-bold ${statusBadgeClassMap[order.status]}`}>
                      {statusLabelMap[order.status]}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                      title={`Xem chi tiết đơn #${order.id}`}
                    >
                      <Eye size={17} />
                    </button>
                  </td>
                  <td className="px-4 py-4 text-right">
                    {(() => {
                      const availableStatuses = getAvailableStatusOptions(order.status)

                      return (
                    <select
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm"
                      disabled={updatingId === order.id}
                      value={order.status}
                      onChange={(event) => {
                        const nextStatus = event.target.value as Order['status']
                        if (nextStatus !== order.status) {
                          const changeFromCompleted =
                            order.status === 'completed' && nextStatus !== 'completed'

                          if (nextStatus === 'cancelled' || nextStatus === 'completed' || changeFromCompleted) {
                            setPendingConfirmation({
                              orderId: order.id,
                              currentStatus: order.status,
                              nextStatus,
                              reason: changeFromCompleted ? 'completedOverride' : 'critical',
                            })
                            return
                          }

                          void updateStatus(order.id, nextStatus)
                        }
                      }}
                    >
                      {availableStatuses.map((status) => (
                        <option key={status} value={status}>
                          {statusSelectLabelMap[status]}
                        </option>
                      ))}
                    </select>
                      )
                    })()}
                  </td>
                  <td className="px-4 py-4 text-right text-xs text-gray-500">
                    {new Date(order.createdAt).toLocaleString('vi-VN')}
                  </td>
                </tr>
              ))}

              {loading && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                    Đang tải đơn hàng...
                  </td>
                </tr>
              )}

              {!loading && orders.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                    Chưa có đơn hàng nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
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

      {message && <p className="text-sm text-[var(--brand-strong)]">{message}</p>}

      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Chi tiết đơn #${selectedOrder.id}` : 'Chi tiết đơn hàng'}
        maxWidth="max-w-3xl"
      >
        {selectedOrder && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Khách hàng</p>
                <p className="mt-2 text-base font-semibold text-slate-900">{selectedOrder.user.fullName}</p>
                <p className="text-sm text-slate-600">{selectedOrder.user.email}</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Thông tin đơn</p>
                <p className="mt-2 text-sm text-slate-700">
                  Trạng thái:{' '}
                  <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-bold ${statusBadgeClassMap[selectedOrder.status]}`}>
                    {statusLabelMap[selectedOrder.status]}
                  </span>
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  Thanh toán: <strong>{getPaymentMethodText(selectedOrder.paymentMethod)}</strong> - {getPaymentStatusText(selectedOrder.paymentStatus)}
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  Ngày tạo: {new Date(selectedOrder.createdAt).toLocaleString('vi-VN')}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">Tổng tiền: {formatVnd(selectedOrder.totalAmount)}</p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Địa chỉ giao hàng</h4>
              <div className="rounded-xl border border-slate-200 bg-white p-4">{renderOrderAddress(selectedOrder.shippingAddress)}</div>
            </div>

            <div>
              <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Sản phẩm đã đặt</h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Sản phẩm</th>
                      <th className="px-4 py-3 text-right">Đơn giá</th>
                      <th className="px-4 py-3 text-right">SL</th>
                      <th className="px-4 py-3 text-right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {selectedOrder.items.map((item) => {
                      const lineTotal = Number(item.unitPrice) * item.quantity
                      const variantLabel = item.variant
                        ? Object.values(item.variant.attributes).join(' / ')
                        : ''
                      const imageUrl = getProductImageUrl(item.product)

                      return (
                        <tr key={item.id}>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-12 w-12 overflow-hidden rounded-lg bg-slate-100">
                                {imageUrl ? (
                                  <img
                                    src={imageUrl}
                                    alt={item.product.name}
                                    className="h-full w-full object-cover"
                                    loading="lazy"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                                    No img
                                  </div>
                                )}
                              </div>
                              <div>
                                <p className="font-medium text-slate-900">{item.product.name}</p>
                                {variantLabel && <p className="text-xs text-slate-500">Biến thể: {variantLabel}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right text-slate-700">{formatVnd(item.unitPrice)}</td>
                          <td className="px-4 py-3 text-right text-slate-700">{item.quantity}</td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatVnd(String(lineTotal))}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {pendingConfirmation && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-lg font-semibold">Xác nhận cập nhật trạng thái</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {pendingConfirmation.reason === 'completedOverride'
                ? (
                    <>
                      Đơn #{pendingConfirmation.orderId} đang ở trạng thái{' '}
                      <strong>{statusSelectLabelMap[pendingConfirmation.currentStatus]}</strong>. Bạn sắp chuyển về{' '}
                      <strong>{statusSelectLabelMap[pendingConfirmation.nextStatus]}</strong>.{' '}
                      Hãy chắc chắn thao tác này là chủ đích vì sẽ thay đổi lịch sử xử lý đơn hàng.
                    </>
                  )
                : (
                    <>
                      Bạn sắp chuyển đơn #{pendingConfirmation.orderId} sang trạng thái{' '}
                      <strong>{statusSelectLabelMap[pendingConfirmation.nextStatus]}</strong>. Hành động này có thể ảnh hưởng trực tiếp đến vận hành.
                    </>
                  )}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setPendingConfirmation(null)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                Hủy
              </button>
              <button
                onClick={() => {
                  const payload = pendingConfirmation
                  setPendingConfirmation(null)
                  void updateStatus(payload.orderId, payload.nextStatus)
                }}
                className="rounded-lg bg-[var(--brand)] px-3 py-2 text-sm font-semibold text-white"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
