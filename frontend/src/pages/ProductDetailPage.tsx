import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from 'axios'
import { clsx } from 'clsx'
import toast from 'react-hot-toast'
import { Heart, Star } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { addGuestCartItem, api, getStoredUser } from '@/lib/api'
import { getTopCategories, trackViewedProduct } from '@/lib/recommendations'
import type { Product, ProductListResponse, ProductVariant } from '@/types/models'
import ProductReviews from '@/components/ProductReviews'

function formatVnd(price: string | number): string {
  const parsed = Number(price)
  if (Number.isNaN(parsed)) return String(price)
  return `${parsed.toLocaleString('vi-VN')} VND`
}

function getCardDisplayPrice(product: Product): string {
  const fallback = product.price
  if (!product.variants || product.variants.length === 0) return fallback

  const defaultVariant = product.variants.find((variant) => variant.isDefault) ?? product.variants[0]
  if (!defaultVariant) return fallback

  if (defaultVariant.price && Number(defaultVariant.price) > 0) return defaultVariant.price
  if (defaultVariant.comparePrice && Number(defaultVariant.comparePrice) > 0) return defaultVariant.comparePrice

  return fallback
}

function getAttributesMap(variants: ProductVariant[]) {
  const map: Record<string, string[]> = {}
  variants.forEach((v) => {
    Object.entries(v.attributes).forEach(([key, val]) => {
      if (!map[key]) map[key] = []
      if (!map[key].includes(val)) map[key].push(val)
    })
  })
  return map
}

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [aiQuestion, setAiQuestion] = useState('')
  const [aiAnswer, setAiAnswer] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [isWishlisted, setIsWishlisted] = useState(false)
  const [wishlistLoading, setWishlistLoading] = useState(false)
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([])
  const [recommendedLoading, setRecommendedLoading] = useState(false)
  const [recommendedCategories, setRecommendedCategories] = useState<string[]>([])

  // Variant States
  const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string>>({})
  const [mainImageUrl, setMainImageUrl] = useState<string | null>(null)
  const aiSessionId = useMemo(() => crypto.randomUUID(), [])

  useEffect(() => {
    async function loadProduct() {
      if (!id) return

      try {
        const response = await api.get<Product>(`/products/${id}`)
        const p = response.data
        setProduct(p)
        trackViewedProduct({ id: p.id, category: p.category, gender: p.gender })

        if (getStoredUser()) {
          try {
            const wishRes = await api.get<{ isInWishlist: boolean }>(`/wishlist/items/${id}/status`)
            setIsWishlisted(Boolean(wishRes.data.isInWishlist))
          } catch {
            setIsWishlisted(false)
          }
        } else {
          setIsWishlisted(false)
        }

        // Pre-select default variant's attributes if available
        if (p.variants && p.variants.length > 0) {
          const defaultVariant = p.variants.find((variant) => variant.isDefault) ?? p.variants[0]
          setSelectedAttributes(defaultVariant.attributes)
        }
      } catch {
        toast.error('Không thể tải chi tiết sản phẩm.')
      } finally {
        setLoading(false)
      }
    }

    void loadProduct()
  }, [id])

  useEffect(() => {
    async function loadRecommendations() {
      if (!product) return
      const categories = getTopCategories(3)
      const categorySeeds = categories.length > 0 ? categories : [product.category]
      setRecommendedCategories(categorySeeds)
      setRecommendedLoading(true)
      try {
        const response = await api.get<ProductListResponse>('/products', {
          params: {
            category: categorySeeds.join(','),
            pageSize: 8,
            sort: 'popular',
          },
        })
        const filtered = response.data.items.filter((item) => item.id !== product.id)
        setRecommendedProducts(filtered)
      } catch {
        setRecommendedProducts([])
      } finally {
        setRecommendedLoading(false)
      }
    }

    void loadRecommendations()
  }, [product])

  // Images logic
  const allImages = useMemo(() => {
    if (!product) return []
    const imgs = product.images ? [...product.images] : []
    imgs.sort((a, b) => a.sortOrder - b.sortOrder)
    if (imgs.length === 0 && product.imageUrl) {
      return [{ id: 'main', url: product.imageUrl, isDefault: true, sortOrder: 0 }]
    }
    if (imgs.length > 0) {
      const defaultIndex = imgs.findIndex((img) => img.isDefault)
      if (defaultIndex > 0) {
        const [defaultImage] = imgs.splice(defaultIndex, 1)
        imgs.unshift(defaultImage)
      }
    }
    return imgs
  }, [product])

  useEffect(() => {
    if (allImages.length > 0) {
      setMainImageUrl(allImages[0].url)
      return
    }
    setMainImageUrl(null)
  }, [allImages])

  // Variant logic
  const attributesMap = useMemo(() => {
    return product?.variants ? getAttributesMap(product.variants) : {}
  }, [product?.variants])

  const matchedVariant = useMemo(() => {
    if (!product || !product.variants || product.variants.length === 0) return null

    const selectedEntries = Object.entries(selectedAttributes).filter(([, value]) => Boolean(value))
    if (selectedEntries.length === 0) {
      return product.variants.find((variant) => variant.isDefault) ?? product.variants[0]
    }

    const partialMatches = product.variants.filter((variant) =>
      selectedEntries.every(([key, value]) => variant.attributes[key] === value),
    )

    if (partialMatches.length === 0) return null

    // Prefer exact match when all known attributes are selected.
    const exactMatch = partialMatches.find((variant) =>
      Object.entries(attributesMap).every(([key]) => {
        const selectedValue = selectedAttributes[key]
        return selectedValue ? variant.attributes[key] === selectedValue : false
      }),
    )

    return exactMatch ?? partialMatches[0]
  }, [product, attributesMap, selectedAttributes])

  const variantPrice = matchedVariant?.price ? Number(matchedVariant.price) : null
  const variantComparePrice = matchedVariant?.comparePrice ? Number(matchedVariant.comparePrice) : null
  const productPrice = product?.price ? Number(product.price) : 0
  const productComparePrice = product?.comparePrice ? Number(product.comparePrice) : null

  const displayPrice =
    variantPrice !== null
      ? variantPrice
      : variantComparePrice !== null
        ? variantComparePrice
        : productPrice

  const displayComparePrice =
    variantPrice !== null
      ? variantComparePrice
      : variantComparePrice !== null
        ? null
        : productComparePrice
  const displayStock = matchedVariant ? matchedVariant.stock : product?.stock ?? 0
  const isOutOfStock = displayStock <= 0

  function handleSelectAttribute(key: string, value: string) {
    setSelectedAttributes((prev) => ({ ...prev, [key]: value }))
  }

  async function askGemini(questionText?: string) {
    if (!product) return

    const question = (questionText ?? aiQuestion).trim()
    if (!question) {
      toast.error('Vui lòng nhập câu hỏi cho Gemini.')
      return
    }

    if (aiLoading) return

    setAiLoading(true)

    const selectedVariantText = Object.entries(selectedAttributes)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ')

    const prompt = [
      'Ngữ cảnh sản phẩm Crazybone:',
      `- Tên: ${product.name}`,
      `- Danh mục: ${product.category}`,
      `- Giá hiện tại: ${displayPrice ? formatVnd(displayPrice) : 'Đang cập nhật'}`,
      `- Tồn kho: ${displayStock}`,
      `- Biến thể đang chọn: ${selectedVariantText || 'Chưa chọn'}`,
      `- Mô tả: ${product.description ?? 'Không có mô tả'}`,
      '',
      'Yêu cầu: Trả lời bằng tiếng Việt, ngắn gọn, rõ ràng theo góc nhìn tư vấn mua hàng.',
      `Câu hỏi khách: ${question}`,
    ].join('\n')

    try {
      const response = await api.post<{ reply: string }>('/chatbot/message', {
        sessionId: aiSessionId,
        message: prompt,
      })
      setAiAnswer(response.data.reply)
      setAiQuestion('')
    } catch {
      setAiAnswer('AI Gemini đang bận, bạn thử lại sau vài giây nhé.')
      toast.error('Gemini đang bận, vui lòng thử lại sau.')
    } finally {
      setAiLoading(false)
    }
  }

  async function addToCart() {
    if (!product) return

    const needsVariantSelection = product.variants && product.variants.length > 0
    if (needsVariantSelection && !matchedVariant) {
      toast.error('Vui lòng chọn đầy đủ phân loại (Màu, Size) trước khi mua.')
      return
    }

    if (isOutOfStock) {
      toast.error('Sản phẩm hoặc phân loại bạn chọn đã hết hàng.')
      return
    }

    try {
      await api.post('/cart/items', {
        productId: product.id,
        variantId: matchedVariant?.id ?? undefined,
        quantity: 1,
      })
      toast.success('Đã thêm vào giỏ hàng.')
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        addGuestCartItem(product.id, 1, matchedVariant?.id)
        toast.success('Bạn chưa đăng nhập. Sản phẩm đã được lưu vào giỏ tạm.')
        return
      }
      toast.error('Không thể thêm vào giỏ hàng. Vui lòng thử lại.')
    }
  }

  async function toggleWishlist() {
    if (!product || wishlistLoading) return

    if (!getStoredUser()) {
      toast.error('Vui lòng đăng nhập để sử dụng wishlist.')
      return
    }

    try {
      setWishlistLoading(true)

      if (isWishlisted) {
        await api.delete(`/wishlist/items/${product.id}`)
        setIsWishlisted(false)
        toast.success('Đã xóa khỏi wishlist.')
        return
      }

      await api.post('/wishlist/items', { productId: product.id })
      setIsWishlisted(true)
      toast.success('Đã thêm vào wishlist.')
    } catch {
      toast.error('Không thể cập nhật wishlist. Vui lòng thử lại.')
    } finally {
      setWishlistLoading(false)
    }
  }

  if (loading) {
    return <section className="surface-card rounded-2xl p-5 text-sm">Đang tải chi tiết sản phẩm...</section>
  }

  if (!product) {
    return <section className="surface-card rounded-2xl p-5 text-sm">Sản phẩm không tồn tại.</section>
  }

  return (
    <div className="mx-auto max-w-6xl pb-10">
      <section className="grid gap-6 md:grid-cols-[1fr_1fr]">
        
        {/* Left: Image Gallery */}
        <div className="surface-card rounded-2xl p-4 flex gap-4 flex-col-reverse md:flex-row">
          {/* Thumbnails */}
          {allImages.length > 1 && (
            <div className="flex flex-row md:flex-col gap-3 overflow-x-auto md:overflow-y-auto no-scrollbar md:w-20 shrink-0">
              {allImages.map((img) => (
                <button
                  key={img.id}
                  onClick={() => setMainImageUrl(img.url)}
                  className={clsx(
                    'h-16 w-16 md:h-20 md:w-20 shrink-0 overflow-hidden rounded-xl border-2 transition',
                    mainImageUrl === img.url ? 'border-[var(--brand)]' : 'border-transparent hover:border-slate-300'
                  )}
                >
                  <img src={img.url} alt="Thumbnail" className="h-full w-full object-contain bg-white" loading="lazy" />
                </button>
              ))}
            </div>
          )}

          {/* Main Image */}
          <div className="flex-1 w-full">
            {mainImageUrl ? (
              <div className="h-[300px] md:h-[500px] w-full overflow-hidden rounded-2xl border border-slate-100 bg-white">
                <img
                  src={mainImageUrl}
                  alt={product.name}
                  className="h-full w-full object-contain"
                  loading="lazy"
                />
              </div>
            ) : (
              <div className="flex h-[300px] md:h-[500px] items-center justify-center rounded-2xl bg-white text-sm text-[var(--muted)]">
                Chưa có ảnh sản phẩm
              </div>
            )}
          </div>
        </div>

        {/* Right: Product Info & Variants */}
        <div className="surface-card rounded-2xl p-6 md:p-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{product.category}</p>
          <h2 className="mt-2 text-3xl font-extrabold">{product.name}</h2>
          
          <div className="mt-3 flex items-center gap-2">
            <span className="flex text-[var(--brand)] font-bold">
              {'★'.repeat(Math.round(product.averageRating || 0))}
              {'☆'.repeat(5 - Math.round(product.averageRating || 0))}
            </span>
            <span className="text-sm font-medium text-[var(--muted)]">({product.averageRating?.toFixed(1) || '0.0'})</span>
            <span className="text-sm text-[var(--muted)]">&bull; {product.reviewsCount || 0} Đánh giá</span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">{product.description ?? 'Chưa có mô tả.'}</p>

          <div className="mt-6 flex items-end gap-3 border-b border-slate-200 pb-6">
            <span className="text-3xl font-black text-[var(--brand-strong)]">{formatVnd(displayPrice)}</span>
            {displayComparePrice !== null && Number(displayComparePrice) > Number(displayPrice) && (
              <span className="mb-1 text-sm font-medium text-slate-400 line-through">
                {formatVnd(displayComparePrice)}
              </span>
            )}
            <span className="mb-1 ml-auto rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-600">
              Kho: {displayStock}
            </span>
          </div>

          {/* Variants Rendering */}
          {Object.entries(attributesMap).map(([attrKey, attrValues]) => (
            <div key={attrKey} className="mt-6">
              <h4 className="text-sm font-bold uppercase tracking-wider text-slate-800">{attrKey}</h4>
              <div className="mt-3 flex flex-wrap gap-3">
                {attrValues.map((val) => {
                  const isSelected = selectedAttributes[attrKey] === val
                  return (
                    <button
                      key={val}
                      onClick={() => handleSelectAttribute(attrKey, val)}
                      className={clsx(
                        'min-w-[3rem] rounded-xl border px-4 py-2 text-sm font-semibold transition-all',
                        isSelected 
                          ? 'border-[var(--brand)] bg-[var(--brand)] text-white shadow-md' 
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50'
                      )}
                    >
                      {val}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}

          <div className="mt-8 grid grid-cols-[1fr_auto] gap-3">
            <button
              onClick={() => void addToCart()}
              disabled={isOutOfStock}
              className="w-full rounded-2xl bg-[var(--brand)] py-4 text-base font-bold text-white shadow-lg transition-transform active:scale-95 disabled:opacity-50"
            >
              {isOutOfStock ? 'Hết hàng' : 'THÊM VÀO GIỎ / MUA NGAY'}
            </button>
            <button
              type="button"
              onClick={() => void toggleWishlist()}
              disabled={wishlistLoading}
              className={clsx(
                'inline-flex items-center justify-center rounded-2xl border px-4 text-sm font-semibold transition',
                isWishlisted
                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:text-rose-600',
                wishlistLoading && 'opacity-60',
              )}
              title={isWishlisted ? 'Xóa khỏi wishlist' : 'Thêm vào wishlist'}
            >
              <Heart size={18} fill={isWishlisted ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>
      </section>

      {/* Gemini advisor */}
      <section className="mt-8 surface-card rounded-2xl p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold">Tư vấn AI Gemini cho sản phẩm này</h3>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Đặt câu hỏi trực tiếp để AI phân tích chất liệu, giá, phối đồ và gợi ý mua phù hợp.
            </p>
          </div>
          <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-[var(--brand)]">
            Trợ lý AI theo ngữ cảnh sản phẩm
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void askGemini('So sánh nhanh sản phẩm này với các hãng khác cùng phân khúc về giá và chất liệu.')}
            className="rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-[var(--brand)] transition hover:bg-orange-100"
          >
            So sánh nhanh giá & chất liệu
          </button>
          <button
            type="button"
            onClick={() => void askGemini('Tư vấn chất liệu này có phù hợp thời tiết nóng ẩm không?')}
            className="rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-[var(--brand)] transition hover:bg-orange-100"
          >
            Phù hợp thời tiết?
          </button>
          <button
            type="button"
            onClick={() => void askGemini('Gợi ý cách phối đồ với sản phẩm này để mặc đi làm và đi chơi.')}
            className="rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-[var(--brand)] transition hover:bg-orange-100"
          >
            Gợi ý phối đồ
          </button>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            void askGemini()
          }}
          className="mt-4 flex flex-col gap-3 md:flex-row"
        >
          <input
            value={aiQuestion}
            onChange={(event) => setAiQuestion(event.target.value)}
            placeholder="Nhập câu hỏi cho AI Gemini về sản phẩm này..."
            className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20"
          />
          <button
            type="submit"
            disabled={!aiQuestion.trim() || aiLoading}
            className="h-11 rounded-xl bg-[var(--brand)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {aiLoading ? 'Đang phân tích...' : 'Hỏi Gemini'}
          </button>
        </form>

        {aiAnswer && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--brand)]">Gemini phản hồi</p>
            <div className="text-sm leading-7 text-slate-700">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  p: ({ children }) => <p className="mb-3 whitespace-pre-wrap last:mb-0">{children}</p>,
                  ul: ({ children }) => <ul className="mb-3 ml-5 list-disc space-y-1 last:mb-0">{children}</ul>,
                  ol: ({ children }) => <ol className="mb-3 ml-5 list-decimal space-y-1 last:mb-0">{children}</ol>,
                  li: ({ children }) => <li>{children}</li>,
                  code: ({ children, ...props }) => {
                    const inline = !String(props.className ?? '').includes('language-')
                    if (inline) {
                      return (
                        <code className="rounded bg-orange-50 px-1 py-0.5 font-mono text-xs text-orange-700">
                          {children}
                        </code>
                      )
                    }

                    return (
                      <pre className="mb-3 overflow-x-auto rounded-lg bg-slate-900 p-2 text-xs text-slate-100 last:mb-0">
                        <code>{children}</code>
                      </pre>
                    )
                  },
                  a: ({ href, children }) => (
                    <a href={href} target="_blank" rel="noreferrer" className="text-[var(--brand)] underline">
                      {children}
                    </a>
                  ),
                  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                }}
              >
                {aiAnswer}
              </ReactMarkdown>
            </div>
          </div>
        )}

        <p className="mt-3 text-xs text-[var(--muted)]">
          Mẹo: Bạn có thể hỏi AI về chất liệu, độ bền, phối đồ hoặc so sánh nhanh với phân khúc tương tự.
        </p>
      </section>

      {/* Product recommendations */}
      <section className="mt-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--brand)] bg-white p-4 font-bold">
          <div>
            <h3 className="text-xl uppercase text-[var(--brand)]">Gợi ý sản phẩm</h3>
            <p className="mt-1 text-xs font-medium text-gray-500">
              {recommendedCategories.length > 0
                ? `Theo danh mục bạn quan tâm: ${recommendedCategories.join(', ')}`
                : 'Theo danh mục sản phẩm hiện tại.'}
            </p>
          </div>
          <Link to="/products" className="text-sm text-gray-500 hover:text-[var(--brand)] flex items-center gap-1">
            Xem thêm
          </Link>
        </div>

        {recommendedLoading ? (
          <div className="text-center py-10 text-gray-500 bg-white">Đang tải gợi ý...</div>
        ) : recommendedProducts.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {recommendedProducts.map((item) => (
              <ProductCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="text-center py-10 text-gray-500 bg-white">Chưa đủ dữ liệu để gợi ý.</div>
        )}
      </section>

      {/* Ratings Section */}
      <ProductReviews productId={product.id} />
    </div>
  )
}

function ProductCard({ item }: { item: Product }) {
  const displayPrice = getCardDisplayPrice(item)
  const rating = Math.max(0, Math.min(5, Math.round(item.averageRating ?? 0)))
  const reviewsCount = item.reviewsCount ?? 0

  return (
    <Link
      to={`/products/${item.id}`}
      className="bg-white rounded overflow-hidden border border-gray-100 hover:border-[var(--brand)] transition group flex flex-col h-full relative"
    >
      <div className="relative aspect-square overflow-hidden bg-gray-50">
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
            loading="lazy"
          />
        ) : null}
      </div>
      <div className="p-3 flex-1 flex flex-col">
        <h3 className="text-sm text-gray-800 line-clamp-2 mb-2 group-hover:text-[var(--brand)]">{item.name}</h3>
        <div className="mt-auto flex items-end justify-between">
          <span className="font-bold text-[var(--brand)] text-base">{formatVnd(displayPrice)}</span>
        </div>
        <div className="mt-1 flex items-center gap-1 text-[10px] text-gray-500">
          <span className="flex text-yellow-400">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Star key={idx} size={10} fill={idx < rating ? 'currentColor' : 'none'} />
            ))}
          </span>
          <span>{reviewsCount} đánh giá</span>
        </div>
      </div>
    </Link>
  )
}
