import { Link } from 'react-router-dom'
import { useCallback, useEffect, useState } from 'react'
import { Heart, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

import { api } from '@/lib/api'
import type { WishlistItem, WishlistResponse } from '@/types/models'

function formatVnd(price: string | number): string {
  const parsed = Number(price)
  if (Number.isNaN(parsed)) return String(price)
  return `${parsed.toLocaleString('vi-VN')} VND`
}

export default function WishlistPage() {
  const [items, setItems] = useState<WishlistItem[]>([])
  const [loading, setLoading] = useState(true)

  const loadWishlist = useCallback(async () => {
    try {
      setLoading(true)
      const response = await api.get<WishlistResponse>('/wishlist')
      setItems(response.data.items)
    } catch {
      toast.error('Không thể tải danh sách yêu thích.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadWishlist()
  }, [loadWishlist])

  async function removeFromWishlist(productId: string) {
    try {
      await api.delete(`/wishlist/items/${productId}`)
      toast.success('Đã xóa khỏi danh sách yêu thích.')
      await loadWishlist()
    } catch {
      toast.error('Không thể xóa khỏi wishlist.')
    }
  }

  return (
    <section className="space-y-4">
      <div className="surface-card rounded-2xl border border-gray-100 p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">Sản phẩm yêu thích</h1>
          <span className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-600">
            <Heart size={14} fill="currentColor" /> {items.length} sản phẩm
          </span>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Đang tải wishlist...</p>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center">
            <p className="text-sm text-slate-500">Bạn chưa có sản phẩm yêu thích nào.</p>
            <Link
              to="/products"
              className="mt-4 inline-block rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white"
            >
              Khám phá sản phẩm
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <article key={item.productId} className="group relative flex h-full flex-col overflow-hidden rounded border border-gray-100 bg-white transition hover:border-[var(--brand)]">
                <Link to={`/products/${item.productId}`} className="relative aspect-square overflow-hidden bg-gray-50">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-sm text-slate-400">No image</div>
                  )}
                </Link>

                <div className="flex flex-1 flex-col p-3">
                  <Link to={`/products/${item.productId}`} className="min-h-[40px]">
                    <p className="line-clamp-2 text-sm text-gray-800 group-hover:text-[var(--brand)]">{item.name}</p>
                  </Link>
                  <p className="mt-1 text-xs text-gray-500">{item.category}</p>

                  <div className="mt-2 flex items-end gap-2">
                    <span className="text-base font-bold text-[var(--brand)]">{formatVnd(item.price)}</span>
                    {item.comparePrice && Number(item.comparePrice) > Number(item.price) && (
                      <span className="text-xs text-slate-400 line-through">{formatVnd(item.comparePrice)}</span>
                    )}
                  </div>

                  <button
                    onClick={() => void removeFromWishlist(item.productId)}
                    className="mt-3 inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-100"
                    title="Xóa khỏi wishlist"
                  >
                    <Trash2 size={14} /> Xóa khỏi yêu thích
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
