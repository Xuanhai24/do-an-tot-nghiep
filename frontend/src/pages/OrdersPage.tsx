import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle, Clock, XCircle, Package, Truck, AlertCircle } from 'lucide-react'

import { api } from '@/lib/api'
import type { Order, Product } from '@/types/models'

function formatVnd(price: string | number): string {
  const parsed = Number(price)
  if (Number.isNaN(parsed)) return String(price)
  return parsed.toLocaleString('vi-VN') + ' ₫'
}

function getProductImage(product: Product): string | null {
  if (product.images && product.images.length > 0) {
    const defaultImg = product.images.find((i) => i.isDefault)
    return defaultImg?.url ?? product.images[0].url
  }
  return product.imageUrl ?? null
}

const getStatusConfig = (status: string) => {
  switch (status) {
    case 'pending': return { label: 'Chờ xác nhận', color: 'bg-orange-50 text-orange-700 border-orange-200', icon: Clock }
    case 'paid': return { label: 'Đã thanh toán', color: 'bg-blue-50 text-blue-700 border-blue-200', icon: CheckCircle }
    case 'shipping': return { label: 'Đang giao hàng', color: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: Truck }
    case 'completed': return { label: 'Hoàn thành', color: 'bg-green-50 text-green-700 border-green-200', icon: Package }
    case 'cancelled': return { label: 'Đã hủy', color: 'bg-red-50 text-red-700 border-red-200', icon: XCircle }
    default: return { label: status, color: 'bg-slate-50 text-slate-700 border-slate-200', icon: Clock }
  }
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const created = searchParams.get('created')
    const orderId = searchParams.get('orderId')
    if (created === '1') {
      setMessage({ text: orderId ? `Đặt hàng thành công. Mã đơn #${orderId}.` : 'Đặt hàng thành công.', type: 'success' })
      return
    }

    const payment = searchParams.get('payment')
    if (payment === 'success') {
      setMessage({ text: 'Thanh toán VNPay thành công.', type: 'success' })
      return
    }
    if (payment === 'failed') {
      setMessage({ text: 'Thanh toán VNPay thất bại.', type: 'error' })
      return
    }
    if (payment === 'invalid-signature') {
      setMessage({ text: 'Giao dịch không hợp lệ: sai chữ ký.', type: 'error' })
      return
    }
    if (payment === 'invalid-order') {
      setMessage({ text: 'Không tìm thấy đơn hàng cho giao dịch VNPay.', type: 'error' })
    }
  }, [searchParams])

  useEffect(() => {
    let mounted = true

    async function loadOrders() {
      try {
        setLoading(true)
        const response = await api.get<Order[]>('/orders')
        if (mounted) setOrders(response.data)
      } catch {
        if (mounted) setMessage({ text: 'Bạn cần đăng nhập để xem đơn hàng.', type: 'error' })
      } finally {
        if (mounted) setLoading(false)
      }
    }

    void loadOrders()
    return () => {
      mounted = false
    }
  }, [])

  async function cancelOrder(orderId: string) {
    if (!window.confirm('Bạn có chắc chắn muốn hủy đơn hàng này không?')) return;
    
    try {
      setCancellingId(orderId)
      await api.post(`/orders/${orderId}/cancel`)
      setOrders((prev) =>
        prev.map((order) => (order.id === orderId ? { ...order, status: 'cancelled' } : order)),
      )
      setMessage({ text: `Đã hủy đơn #${orderId} thành công.`, type: 'success' })
    } catch {
      setMessage({ text: 'Không thể hủy đơn. Chỉ đơn chờ xác nhận mới có thể hủy.', type: 'error' })
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <section className="mx-auto max-w-4xl py-6 space-y-6">
       {/* Breadcrumb */}
       <nav className="flex items-center gap-2 text-sm text-[var(--muted)]">
        <Link to="/account" className="hover:text-[var(--brand)]">Tài khoản</Link>
        <span>›</span>
        <span className="font-semibold text-slate-800">Đơn hàng của tôi</span>
      </nav>

      {/* Header */}
      <div className="flex items-end justify-between border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Đơn hàng của tôi</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Quản lý và theo dõi trạng thái đơn hàng của bạn.</p>
        </div>
      </div>

      {message && (
        <div className={`flex items-center gap-3 p-4 rounded-xl border ${message.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
           {message.type === 'success' ? <CheckCircle className="h-5 w-5 text-green-500" /> : <AlertCircle className="h-5 w-5 text-red-500" />}
           <p className="text-sm font-medium">{message.text}</p>
        </div>
      )}

      {loading ? (
         <div className="py-16 flex flex-col items-center justify-center text-[var(--muted)]">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-[var(--brand)] border-t-transparent" />
            <p className="mt-3 text-sm">Đang tải đơn hàng...</p>
         </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-16 text-center">
           <Package className="h-16 w-16 text-slate-300 mb-4" />
           <h3 className="text-lg font-bold text-slate-700">Bạn chưa có đơn hàng nào</h3>
           <p className="text-sm text-[var(--muted)] mt-1 mb-6">Hãy tham quan cửa hàng và mua sắm ngay nhé.</p>
           <Link to="/products" className="bg-[var(--brand)] hover:bg-orange-600 text-white px-6 py-2.5 rounded-xl text-sm font-bold transition">
             Tiếp tục mua sắm
           </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const statusConfig = getStatusConfig(order.status)
            const StatusIcon = statusConfig.icon
            
            return (
              <article key={order.id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition duration-200">
                {/* Order Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 px-6 py-4 border-b border-slate-200">
                  <div className="space-y-1">
                    <Link to={`/orders/${order.id}`} className="text-sm tracking-wide font-bold uppercase text-[var(--brand)] hover:underline">
                       Mã đơn hàng: #{order.id}
                    </Link>
                    <p className="text-xs text-slate-500">Ngày đặt: {new Date(order.createdAt).toLocaleDateString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold ${statusConfig.color}`}>
                    <StatusIcon className="h-3.5 w-3.5" />
                    {statusConfig.label}
                  </div>
                </div>

                {/* Order Body */}
                <div className="p-6">
                  <ul className="space-y-4">
                    {order.items.map((item) => {
                      const imgUrl = getProductImage(item.product)
                      const attrs = item.variant
                        ? Object.values(item.variant.attributes).join(' / ')
                        : null
                      return (
                        <li key={item.id} className="flex gap-4">
                           <Link to={`/products/${item.product.id}`} className="block h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
                             {imgUrl ? (
                               <img src={imgUrl} alt={item.product.name} className="h-full w-full object-cover" />
                             ) : (
                               <div className="flex h-full w-full items-center justify-center text-xs text-slate-300">No img</div>
                             )}
                           </Link>
                           <div className="flex flex-1 flex-col justify-center">
                             <Link to={`/products/${item.product.id}`} className="font-bold text-slate-800 hover:text-[var(--brand)] line-clamp-1">
                               {item.product.name}
                             </Link>
                             {attrs && <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-0.5">{attrs}</p>}
                             <p className="text-sm text-slate-500 mt-1">x{item.quantity}</p>
                           </div>
                           <div className="text-right flex flex-col justify-center">
                              <p className="font-bold text-slate-900">{formatVnd(item.unitPrice)}</p>
                           </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>

                {/* Order Footer */}
                <div className="bg-slate-50 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200">
                  <div className="text-sm text-slate-600">
                    <p><span className="font-semibold text-slate-700">Thanh toán:</span> {order.paymentMethod === 'vnpay' ? 'VNPay' : 'COD'} ({order.paymentStatus === 'paid' ? <span className="text-green-600 font-semibold">Đã thanh toán</span> : <span className="text-orange-600 font-semibold">Chưa thanh toán</span>})</p>
                  </div>
                  
                  <div className="flex items-center gap-4 self-end sm:self-auto">
                    <div className="text-sm">
                      <span className="text-slate-600 mr-2">Tổng tiền:</span>
                      <span className="text-lg font-black text-[var(--brand-strong)]">{formatVnd(order.totalAmount)}</span>
                    </div>

                    <Link
                      to={`/orders/${order.id}`}
                      className="rounded-lg bg-orange-50 text-[var(--brand)] border border-orange-200 px-4 py-2 text-sm font-bold transition hover:bg-orange-100"
                    >
                      Xem chi tiết
                    </Link>

                    {order.status === 'pending' && (
                      <button
                        onClick={() => void cancelOrder(order.id)}
                        disabled={cancellingId === order.id}
                        className="rounded-lg bg-red-50 text-red-600 border border-red-200 px-4 py-2 text-sm font-bold transition hover:bg-red-100 disabled:opacity-50"
                      >
                        {cancellingId === order.id ? 'Đang hủy...' : 'Hủy đơn'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
