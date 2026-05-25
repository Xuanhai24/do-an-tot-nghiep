import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { CheckCircle, Clock, XCircle, Package, Truck, ArrowLeft, AlertCircle } from 'lucide-react'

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

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  
  useEffect(() => {
    async function loadOrder() {
      try {
        setLoading(true)
        const response = await api.get<Order>(`/orders/${id}`)
        setOrder(response.data)
      } catch {
        setError('Không thể tải chi tiết đơn hàng.')
      } finally {
        setLoading(false)
      }
    }
    if (id) void loadOrder()
  }, [id])

  async function cancelOrder() {
    if (!order) return
    if (!window.confirm('Bạn có chắc chắn muốn hủy đơn hàng này không?')) return;
    
    try {
      setCancelling(true)
      await api.post(`/orders/${id}/cancel`)
      setOrder({ ...order, status: 'cancelled' })
    } catch {
      alert('Không thể hủy đơn. Chỉ đơn chờ xác nhận mới có thể hủy.')
    } finally {
      setCancelling(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl py-16 flex flex-col items-center justify-center text-[var(--muted)]">
         <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-[var(--brand)] border-t-transparent" />
         <p className="mt-3 text-sm">Đang tải...</p>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-4xl py-12 text-center">
         <AlertCircle className="mx-auto h-12 w-12 text-red-500 mb-4" />
         <h2 className="text-xl font-bold text-slate-800">{error || 'Không tìm thấy đơn hàng'}</h2>
         <button onClick={() => navigate('/orders')} className="mt-6 text-[var(--brand)] hover:underline font-medium">
            Quay lại danh sách đơn hàng
         </button>
      </div>
    )
  }

  const statusConfig = getStatusConfig(order.status)
  const StatusIcon = statusConfig.icon

  return (
    <section className="mx-auto max-w-4xl py-6 space-y-6">
       {/* Breadcrumb */}
       <nav className="flex items-center gap-2 text-sm text-[var(--muted)]">
        <Link to="/account" className="hover:text-[var(--brand)]">Tài khoản</Link>
        <span>›</span>
        <Link to="/orders" className="hover:text-[var(--brand)]">Đơn hàng của tôi</Link>
        <span>›</span>
        <span className="font-semibold text-slate-800">Chi tiết đơn hàng #{order.id}</span>
      </nav>

      {/* Header */}
      <div className="flex items-center justify-between pb-2">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/orders')} className="p-2 -ml-2 rounded-full hover:bg-slate-100 transition text-slate-500">
            <ArrowLeft size={20} />
          </button>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Chi tiết đơn hàng</h2>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column - Product List & Timeline */}
        <div className="md:col-span-2 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-bold uppercase text-slate-700">Mã đơn: <span className="text-slate-900">#{order.id}</span></h3>
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold ${statusConfig.color}`}>
                <StatusIcon className="h-3.5 w-3.5" />
                {statusConfig.label}
              </div>
            </div>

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
                        </div>
                        <div className="text-right flex flex-col justify-center gap-1">
                          <p className="font-bold text-slate-900">{formatVnd(item.unitPrice)}</p>
                          <p className="text-sm text-slate-500">SL: x{item.quantity}</p>
                        </div>
                    </li>
                  )
                })}
              </ul>
            </div>
            
            <div className="border-t border-slate-200 bg-slate-50 p-6 flex justify-end">
              <table className="text-sm w-full sm:w-1/2">
                <tbody>
                  <tr>
                    <td className="py-2 text-slate-600">Tổng tiền hàng</td>
                    <td className="py-2 text-right font-medium">{formatVnd(order.totalAmount)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-600">Phí vận chuyển</td>
                    <td className="py-2 text-right font-medium">Miễn phí</td>
                  </tr>
                  <tr className="font-bold text-base border-t border-slate-200">
                    <td className="py-3 text-slate-900">Thành tiền</td>
                    <td className="py-3 text-right text-[var(--brand-strong)] text-xl">{formatVnd(order.totalAmount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column - Info */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
               <Truck className="h-5 w-5 text-slate-400" /> Địa chỉ nhận hàng
            </h3>
            <div className="text-sm text-slate-600 space-y-1.5">
              <p className="font-semibold text-slate-800">Khách hàng</p>
              <p>{order.shippingAddress || 'Không có địa chỉ'}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
               <Package className="h-5 w-5 text-slate-400" /> Thông tin thanh toán
            </h3>
            <div className="text-sm space-y-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Phương thức</span>
                <span className="font-bold uppercase text-slate-700">{order.paymentMethod === 'vnpay' ? 'VNPay' : 'COD'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Trạng thái</span>
                <span className={`font-semibold ${order.paymentStatus === 'paid' ? 'text-green-600' : 'text-orange-600'}`}>
                  {order.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Ngày đặt</span>
                <span className="text-right">{new Date(order.createdAt).toLocaleString('vi-VN')}</span>
              </div>
            </div>
          </div>

          {order.status === 'pending' && (
            <button
               onClick={cancelOrder}
               disabled={cancelling}
               className="w-full py-4 text-sm font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-2xl transition disabled:opacity-50"
            >
               {cancelling ? 'Đang xử lý...' : 'Hủy Đơn Hàng'}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
