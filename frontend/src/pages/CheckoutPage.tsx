import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { api, getStoredUser } from '@/lib/api'
import type { Cart, ShippingFeePreview } from '@/types/models'

function formatVnd(price: string | number): string {
  const parsed = Number(price)
  if (Number.isNaN(parsed)) return String(price)
  return parsed.toLocaleString('vi-VN') + ' ₫'
}

function getProductImage(product: any): string | null {
  if (product.images && product.images.length > 0) {
    const defaultImg = product.images.find((i: any) => i.isDefault)
    return defaultImg?.url ?? product.images[0].url
  }
  return product.imageUrl ?? null
}

export default function CheckoutPage() {
  const [cart, setCart] = useState<Cart | null>(null)
  const [shippingPreview, setShippingPreview] = useState<ShippingFeePreview | null>(null)
  const [shippingLoading, setShippingLoading] = useState(false)
  const [shippingError, setShippingError] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const navigate = useNavigate()
  const user = useMemo(() => getStoredUser(), [])

  // Form fields
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [shippingAddress, setShippingAddress] = useState(user?.address ?? '')
  const [note, setNote] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'vnpay'>('cod')

  useEffect(() => {
    let mounted = true

    async function loadCart() {
      try {
        const response = await api.get<Cart>('/cart')
        if (mounted) {
          setCart(response.data)
        }
      } catch {
        if (mounted) {
          setMessage('Không thể tải giỏ hàng. Vui lòng thử lại.')
        }
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
    }

    void loadCart()

    return () => {
      mounted = false
    }
  }, [])

  const total = useMemo(() => {
    if (!cart) return 0
    return cart.items.reduce((sum, item) => {
      const price = item.variant?.price ?? item.product.price
      return sum + Number(price) * item.quantity
    }, 0)
  }, [cart])

  const itemCount = useMemo(() => {
    if (!cart) return 0
    return cart.items.reduce((s, i) => s + i.quantity, 0)
  }, [cart])

  useEffect(() => {
    let mounted = true

    async function loadShippingPreview() {
      try {
        setShippingLoading(true)
        setShippingError('')
        const response = await api.get<ShippingFeePreview>('/orders/shipping-fee-preview', {
          params: {
            subtotal: total,
            paymentMethod,
          },
        })
        if (mounted) {
          setShippingPreview(response.data)
        }
      } catch {
        if (mounted) {
          setShippingPreview(null)
          setShippingError('Không tải được phí vận chuyển')
        }
      } finally {
        if (mounted) {
          setShippingLoading(false)
        }
      }
    }

    if (total <= 0) {
      setShippingPreview(null)
      setShippingLoading(false)
      setShippingError('')
      return
    }

    void loadShippingPreview()
    return () => {
      mounted = false
    }
  }, [total, paymentMethod])

  const shippingFee = shippingPreview?.shippingFee ?? 0
  const codExtraFee = shippingPreview?.codExtraFee ?? 0
  const grandTotal = total + shippingFee + codExtraFee

  async function placeOrder() {
    if (!cart || cart.items.length === 0) {
      setMessage('Giỏ hàng đang trống.')
      return
    }

    if (!fullName.trim()) {
      setMessage('Vui lòng nhập họ và tên người nhận.')
      return
    }

    if (!phone.trim()) {
      setMessage('Vui lòng nhập số điện thoại.')
      return
    }

    if (shippingAddress.trim().length < 8) {
      setMessage('Vui lòng nhập địa chỉ giao hàng đầy đủ hơn.')
      return
    }

    if (!confirmed) {
      setMessage('Vui lòng xác nhận thông tin đơn hàng trước khi đặt.')
      return
    }

    try {
      setSubmitting(true)
      setMessage('')

      const fullAddress = `${fullName} | ${phone}${note ? ' | ' + note : ''}\n${shippingAddress}`

      const orderResponse = await api.post<{ id: string }>('/orders', {
        shippingAddress: fullAddress,
        paymentMethod,
        items: cart.items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId ?? undefined,
          quantity: item.quantity,
        })),
      })

      const orderId = orderResponse.data.id

      if (paymentMethod === 'vnpay') {
        const paymentResponse = await api.post<{ paymentUrl: string }>(`/orders/${orderId}/vnpay-url`)
        await api.delete('/cart/clear')
        window.location.href = paymentResponse.data.paymentUrl
        return
      }

      await api.delete('/cart/clear')
      navigate(`/orders?created=1&orderId=${orderId}`)
    } catch {
      setMessage('Đặt hàng thất bại. Vui lòng kiểm tra lại thông tin.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-5xl py-10 text-center text-sm text-[var(--muted)]">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-[var(--brand)] border-t-transparent" />
        <p className="mt-3">Đang tải thông tin thanh toán...</p>
      </section>
    )
  }

  if (!cart || cart.items.length === 0) {
    return (
      <section className="mx-auto max-w-5xl space-y-4 py-6">
        <div className="surface-card rounded-2xl p-5 md:p-6">
          <h2 className="text-2xl font-bold">Thanh toán</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">Không có sản phẩm nào trong giỏ hàng.</p>
        </div>
        <Link
          to="/products"
          className="inline-flex rounded-xl bg-[var(--brand)] px-5 py-3 text-sm font-semibold text-white"
        >
          Tiếp tục mua sắm
        </Link>
      </section>
    )
  }

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm transition focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/20'

  return (
    <section className="mx-auto max-w-5xl py-4">
      {/* Breadcrumb */}
      <nav className="mb-5 flex items-center gap-2 text-sm text-[var(--muted)]">
        <Link to="/cart" className="hover:text-[var(--brand)]">Giỏ hàng</Link>
        <span>›</span>
        <span className="font-semibold text-slate-800">Thanh toán</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* Left Column: Form */}
        <div className="space-y-6">
          {/* Shipping Info Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--brand)] text-sm font-bold text-white">1</div>
              <h2 className="text-lg font-bold">Thông tin giao hàng</h2>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Họ và tên <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Số điện thoại <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0912 345 678"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Địa chỉ giao hàng <span className="text-red-500">*</span>
              </label>
              <textarea
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                className={inputClass + ' resize-none'}
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
                rows={3}
              />
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Ghi chú <span className="text-xs font-normal text-slate-400">(không bắt buộc)</span>
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={inputClass + ' resize-none'}
                placeholder="Ví dụ: Giao giờ hành chính, gọi trước khi giao..."
                rows={2}
              />
            </div>
          </div>

          {/* Payment Method Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--brand)] text-sm font-bold text-white">2</div>
              <h2 className="text-lg font-bold">Phương thức thanh toán</h2>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition ${
                  paymentMethod === 'cod'
                    ? 'border-[var(--brand)] bg-orange-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="accent-[var(--brand)]"
                />
                <div>
                  <p className="text-sm font-bold">Thanh toán khi nhận hàng</p>
                  <p className="text-xs text-[var(--muted)]">COD — Trả tiền mặt khi shipper giao</p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition ${
                  paymentMethod === 'vnpay'
                    ? 'border-[var(--brand)] bg-orange-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'vnpay'}
                  onChange={() => setPaymentMethod('vnpay')}
                  className="accent-[var(--brand)]"
                />
                <div>
                  <p className="text-sm font-bold">VNPay</p>
                  <p className="text-xs text-[var(--muted)]">Chuyển khoản / Ví điện tử / QR</p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary */}
        <aside className="sticky top-24 h-fit space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-lg font-bold">Đơn hàng ({itemCount} sản phẩm)</h3>

          <ul className="max-h-80 space-y-3 overflow-y-auto pr-1" style={{ scrollbarWidth: 'thin' }}>
            {cart.items.map((item) => {
              const displayPrice = item.variant?.price ?? item.product.price
              const attrs = item.variant
                ? Object.values(item.variant.attributes).join(' / ')
                : null
              const imgUrl = getProductImage(item.product)
              return (
                <li key={item.id} className="flex gap-3 border-b border-slate-100 pb-3 last:border-0">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {imgUrl ? (
                      <img src={imgUrl} alt={item.product.name} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-300">img</div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-center gap-0.5">
                    <p className="text-sm font-semibold leading-tight text-slate-800">{item.product.name}</p>
                    {attrs && (
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{attrs}</p>
                    )}
                    <p className="text-xs text-[var(--muted)]">x{item.quantity}</p>
                  </div>
                  <p className="shrink-0 self-center text-sm font-bold text-slate-800">
                    {formatVnd(Number(displayPrice) * item.quantity)}
                  </p>
                </li>
              )
            })}
          </ul>

          <hr className="border-dashed border-slate-200" />

          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Tạm tính</span>
              <span>{formatVnd(total)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Phí vận chuyển</span>
              {shippingLoading ? (
                <span className="font-semibold text-slate-500">Đang tính...</span>
              ) : shippingError ? (
                <span className="font-semibold text-amber-600">Chưa tính được</span>
              ) : shippingFee === 0 ? (
                <span className="font-semibold text-green-600">Miễn phí</span>
              ) : (
                <span className="font-semibold">{formatVnd(shippingFee)}</span>
              )}
            </div>
            {codExtraFee > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Phụ phí COD</span>
                <span className="font-semibold">{formatVnd(codExtraFee)}</span>
              </div>
            )}
            {shippingError && (
              <p className="text-xs text-amber-600">{shippingError}. Vui lòng thử lại sau ít phút.</p>
            )}
          </div>

          <hr className="border-dashed border-slate-200" />

          <div className="flex items-center justify-between text-lg font-extrabold">
            <span>Tổng cộng</span>
            <span className="text-[var(--brand-strong)]">{formatVnd(grandTotal)}</span>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-500">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 accent-[var(--brand)]"
            />
            <span>
              Tôi xác nhận thông tin giao hàng là chính xác và đồng ý{' '}
              <Link to="/terms" className="text-[var(--brand)] underline">điều khoản mua hàng</Link>.
            </span>
          </label>

          <button
            disabled={submitting || !confirmed}
            onClick={() => void placeOrder()}
            className="w-full rounded-xl bg-[var(--brand)] py-3.5 text-sm font-bold text-white shadow-md transition-all hover:shadow-lg active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <span className="flex items-center justify-center gap-2">
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Đang xử lý...
              </span>
            ) : (
              'ĐẶT HÀNG'
            )}
          </button>

          {message && <p className="text-center text-sm font-medium text-red-500">{message}</p>}
        </aside>
      </div>
    </section>
  )
}
