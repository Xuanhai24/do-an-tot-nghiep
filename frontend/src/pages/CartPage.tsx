import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  api,
  getGuestCartItems,
  getStoredUser,
  removeGuestCartItem,
  updateGuestCartItemQuantity,
} from '@/lib/api'
import type { Cart, Product, ShippingFeePreview } from '@/types/models'

type GuestCartLine = {
  product: Product
  variantId?: string | null
  quantity: number
}

function formatVariantName(product: Product, variantId?: string | null) {
  if (!variantId || !product.variants) return null
  const variant = product.variants.find((v) => String(v.id) === String(variantId))
  if (!variant) return null
  return Object.values(variant.attributes).join(' / ')
}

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

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null)
  const [guestItems, setGuestItems] = useState<GuestCartLine[]>([])
  const [shippingPreview, setShippingPreview] = useState<ShippingFeePreview | null>(null)
  const [shippingLoading, setShippingLoading] = useState(false)
  const [shippingError, setShippingError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()
  const user = useMemo(() => getStoredUser(), [])

  async function loadCart() {
    try {
      setLoading(true)

      if (!user) {
        const lines = getGuestCartItems()
        if (lines.length === 0) {
          setGuestItems([])
          return
        }

        const productResults = await Promise.allSettled(
          lines.map((line) => api.get<Product>(`/products/${line.productId}`)),
        )

        const nextGuestItems: GuestCartLine[] = []
        productResults.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            nextGuestItems.push({
              product: result.value.data,
              variantId: lines[index].variantId,
              quantity: lines[index].quantity,
            })
          }
        })

        setGuestItems(nextGuestItems)
        return
      }

      const response = await api.get<Cart>('/cart')
      setCart(response.data)
    } catch {
      setMessage('Không thể tải giỏ hàng. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadCart()
  }, [user])

  const total = useMemo(() => {
    if (user && cart) {
      return cart.items.reduce((sum, item) => {
        const price = item.variant?.price ?? item.product.price
        return sum + Number(price) * item.quantity
      }, 0)
    }

    return guestItems.reduce((sum, item) => {
      const variant = item.product.variants?.find((v) => String(v.id) === String(item.variantId))
      const price = variant?.price ?? item.product.price
      return sum + Number(price) * item.quantity
    }, 0)
  }, [cart, guestItems, user])

  const itemCount = useMemo(() => {
    if (user && cart) return cart.items.reduce((s, i) => s + i.quantity, 0)
    return guestItems.reduce((s, i) => s + i.quantity, 0)
  }, [cart, guestItems, user])

  useEffect(() => {
    let mounted = true

    async function loadShippingPreview() {
      try {
        setShippingLoading(true)
        setShippingError('')
        const response = await api.get<ShippingFeePreview>('/orders/shipping-fee-preview', {
          params: {
            subtotal: total,
            paymentMethod: 'cod',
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
  }, [total])

  const shippingFee = shippingPreview?.shippingFee ?? 0
  const codFee = shippingPreview?.codExtraFee ?? 0
  const grandTotal = total + shippingFee + codFee

  async function updateQuantity(itemId: string, quantity: number) {
    await api.patch(`/cart/items/${itemId}`, { quantity })
    await loadCart()
  }

  async function removeItem(itemId: string) {
    await api.delete(`/cart/items/${itemId}`)
    await loadCart()
  }

  function updateGuestQuantity(productId: string, quantity: number, variantId?: string | null) {
    updateGuestCartItemQuantity(productId, quantity, variantId)
    setGuestItems((prev) =>
      prev.map((item) =>
        item.product.id === productId && item.variantId === variantId
          ? { ...item, quantity: Math.max(1, quantity) }
          : item,
      ),
    )
  }

  function removeGuestItem(productId: string, variantId?: string | null) {
    removeGuestCartItem(productId, variantId)
    setGuestItems((prev) =>
      prev.filter((item) => !(item.product.id === productId && item.variantId === variantId)),
    )
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-4xl py-10 text-center text-sm text-[var(--muted)]">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-[var(--brand)] border-t-transparent" />
        <p className="mt-3">Đang tải giỏ hàng...</p>
      </section>
    )
  }

  const authItems = cart?.items ?? []
  const hasItems = user ? authItems.length > 0 : guestItems.length > 0

  /* Common cart item renderer */
  function renderCartItem(config: {
    key: string
    product: Product
    variantLabel: string | null
    price: string
    quantity: number
    subtotal: number
    onIncrease: () => void
    onDecrease: () => void
    onRemove: () => void
  }) {
    const imgUrl = getProductImage(config.product)
    return (
      <article
        key={config.key}
        className="group flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-md"
      >
        {/* Thumbnail */}
        <Link
          to={`/products/${config.product.id}`}
          className="block h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-28 sm:w-28"
        >
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={config.product.name}
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-[var(--muted)]">
              No img
            </div>
          )}
        </Link>

        {/* Details */}
        <div className="flex flex-1 flex-col justify-between gap-2">
          <div>
            <Link
              to={`/products/${config.product.id}`}
              className="text-base font-bold text-slate-800 hover:text-[var(--brand)] sm:text-lg"
            >
              {config.product.name}
            </Link>
            {config.variantLabel && (
              <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                {config.variantLabel}
              </p>
            )}
            <p className="mt-1 text-sm font-semibold text-[var(--brand-strong)]">
              {formatVnd(config.price)}
            </p>
          </div>

          {/* Bottom row: quantity + remove */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-0 rounded-lg border border-slate-200">
              <button
                onClick={config.onDecrease}
                className="flex h-9 w-9 items-center justify-center text-lg font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                −
              </button>
              <span className="w-10 text-center text-sm font-bold tabular-nums">{config.quantity}</span>
              <button
                onClick={config.onIncrease}
                className="flex h-9 w-9 items-center justify-center text-lg font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                +
              </button>
            </div>

            <div className="flex items-center gap-4">
              <p className="hidden text-sm font-bold text-slate-800 sm:block">
                {formatVnd(config.subtotal)}
              </p>
              <button
                onClick={config.onRemove}
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                title="Xóa"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </article>
    )
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6 py-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">Giỏ hàng</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {user
              ? `${itemCount} sản phẩm trong giỏ hàng`
              : 'Giỏ tạm — Đăng nhập để đồng bộ và thanh toán'}
          </p>
        </div>
        <Link
          to="/products"
          className="hidden items-center gap-1 text-sm font-semibold text-[var(--brand)] hover:underline sm:flex"
        >
          ← Tiếp tục mua sắm
        </Link>
      </div>

      {hasItems ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          {/* Item List */}
          <div className="space-y-3">
            {user
              ? authItems.map((item) => {
                  const displayPrice = item.variant?.price ?? item.product.price
                  const attrs = item.variant
                    ? Object.values(item.variant.attributes).join(' / ')
                    : null
                  return renderCartItem({
                    key: item.id,
                    product: item.product,
                    variantLabel: attrs,
                    price: displayPrice,
                    quantity: item.quantity,
                    subtotal: Number(displayPrice) * item.quantity,
                    onIncrease: () => void updateQuantity(item.id, item.quantity + 1),
                    onDecrease: () => {
                      if (item.quantity > 1) void updateQuantity(item.id, item.quantity - 1)
                    },
                    onRemove: () => void removeItem(item.id),
                  })
                })
              : guestItems.map((item) => {
                  const variantAttrs = formatVariantName(item.product, item.variantId)
                  const variant = item.product.variants?.find(
                    (v) => String(v.id) === String(item.variantId),
                  )
                  const displayPrice = variant?.price ?? item.product.price
                  return renderCartItem({
                    key: `${item.product.id}-${item.variantId ?? ''}`,
                    product: item.product,
                    variantLabel: variantAttrs,
                    price: displayPrice,
                    quantity: item.quantity,
                    subtotal: Number(displayPrice) * item.quantity,
                    onIncrease: () =>
                      updateGuestQuantity(item.product.id, item.quantity + 1, item.variantId),
                    onDecrease: () => {
                      if (item.quantity > 1)
                        updateGuestQuantity(item.product.id, item.quantity - 1, item.variantId)
                    },
                    onRemove: () => removeGuestItem(item.product.id, item.variantId),
                  })
                })}
          </div>

          {/* Sidebar summary */}
          <aside className="sticky top-24 h-fit space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-lg font-bold">Tóm tắt đơn hàng</h3>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Tạm tính ({itemCount} sản phẩm)</span>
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
              {codFee > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Phụ phí COD</span>
                  <span className="font-semibold">{formatVnd(codFee)}</span>
                </div>
              )}
              {shippingError && (
                <p className="text-xs text-amber-600">{shippingError}. Vui lòng thử lại sau ít phút.</p>
              )}
            </div>

            <hr className="border-dashed border-slate-200" />

            <div className="flex justify-between text-lg font-extrabold">
              <span>Tổng cộng</span>
              <span className="text-[var(--brand-strong)]">{formatVnd(grandTotal)}</span>
            </div>

            <button
              onClick={() => {
                if (user) {
                  navigate('/checkout')
                  return
                }
                navigate('/auth?redirect=/checkout')
              }}
              className="w-full rounded-xl bg-[var(--brand)] py-3.5 text-sm font-bold text-white shadow-md transition-all hover:shadow-lg active:scale-[0.98]"
            >
              {user ? 'TIẾN HÀNH THANH TOÁN' : 'ĐĂNG NHẬP ĐỂ THANH TOÁN'}
            </button>

            <Link
              to="/products"
              className="block text-center text-sm font-medium text-[var(--brand)] hover:underline sm:hidden"
            >
              ← Tiếp tục mua sắm
            </Link>
          </aside>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-white py-16">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" />
          </svg>
          <p className="text-lg font-bold text-slate-500">Giỏ hàng trống</p>
          <p className="text-sm text-[var(--muted)]">Hãy khám phá các sản phẩm thời trang của chúng tôi!</p>
          <Link
            to="/products"
            className="mt-2 rounded-xl bg-[var(--brand)] px-6 py-3 text-sm font-bold text-white shadow transition hover:shadow-lg"
          >
            Khám phá ngay
          </Link>
        </div>
      )}

      {message && (
        <p className="text-center text-sm font-medium text-[var(--brand-strong)]">{message}</p>
      )}
    </section>
  )
}
