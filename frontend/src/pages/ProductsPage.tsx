import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '@/lib/api'
import type { CategorySummary, Product, ProductListResponse } from '@/types/models'
import { Filter, Star, SearchX, SlidersHorizontal, X } from 'lucide-react'

type SortOption = 'popular' | 'newest' | 'price-asc' | 'price-desc'
const PAGE_SIZE = 12

function isSortOption(value: string | null): value is SortOption {
  return value === 'popular' || value === 'newest' || value === 'price-asc' || value === 'price-desc'
}

function formatVnd(price: string): string {
  const parsed = Number(price)
  if (Number.isNaN(parsed)) return price
  return parsed.toLocaleString('vi-VN') + 'đ'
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

export default function ProductsPage() {
  const [items, setItems] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [allCategories, setAllCategories] = useState<CategorySummary[]>([])

  const [searchParams, setSearchParams] = useSearchParams()
  const sortFromQuery = searchParams.get('sort')
  const minPriceFromQuery = searchParams.get('minPrice')
  const maxPriceFromQuery = searchParams.get('maxPrice')
  const pageFromQuery = Number(searchParams.get('page') ?? '1')
  const normalizedPageFromQuery = Number.isFinite(pageFromQuery) && pageFromQuery > 0 ? pageFromQuery : 1

  const [sortBy, setSortBy] = useState<SortOption>(
    isSortOption(sortFromQuery) ? sortFromQuery : 'popular',
  )
  const [page, setPage] = useState(normalizedPageFromQuery)
  const [priceFromInput, setPriceFromInput] = useState(minPriceFromQuery ?? '')
  const [priceToInput, setPriceToInput] = useState(maxPriceFromQuery ?? '')
  const [priceFromApplied, setPriceFromApplied] = useState<number | null>(
    minPriceFromQuery ? Math.max(0, Number(minPriceFromQuery)) : null,
  )
  const [priceToApplied, setPriceToApplied] = useState<number | null>(
    maxPriceFromQuery ? Math.max(0, Number(maxPriceFromQuery)) : null,
  )

  const keyword = searchParams.get('q') || ''
  const didMountRef = useRef(false)

  const selectedCategories = useMemo(() => {
    const cat = searchParams.get('category')
    return cat ? cat.split(',').filter(Boolean) : []
  }, [searchParams])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  useEffect(() => {
    let mounted = true
    async function fetchProducts() {
      setLoading(true)
      try {
        const response = await api.get<ProductListResponse>('/products', {
          params: {
            ...(keyword ? { q: keyword } : {}),
            ...(selectedCategories.length > 0 ? { category: selectedCategories.join(',') } : {}),
            ...(priceFromApplied !== null ? { minPrice: priceFromApplied } : {}),
            ...(priceToApplied !== null ? { maxPrice: priceToApplied } : {}),
            ...(sortBy !== 'popular' ? { sort: sortBy } : {}),
            page: safePage,
            pageSize: PAGE_SIZE,
          },
        })
        if (!mounted) return

        setItems(response.data.items)
        setTotal(response.data.total)

        const maxPage = Math.max(1, Math.ceil(response.data.total / PAGE_SIZE))
        if (safePage > maxPage) {
          setPage(maxPage)
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }
    void fetchProducts()
    return () => {
      mounted = false
    }
  }, [keyword, selectedCategories, priceFromApplied, priceToApplied, sortBy, safePage])

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true
      return
    }

    setPage(1)
  }, [keyword, selectedCategories, priceFromApplied, priceToApplied, sortBy])

  useEffect(() => {
    const nextPageRaw = Number(searchParams.get('page') ?? '1')
    const nextPage = Number.isFinite(nextPageRaw) && nextPageRaw > 0 ? nextPageRaw : 1
    if (nextPage !== page) {
      setPage(nextPage)
    }
  }, [searchParams, page])

  useEffect(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (sortBy !== 'popular') next.set('sort', sortBy)
      else next.delete('sort')

      if (priceFromApplied !== null) next.set('minPrice', String(priceFromApplied))
      else next.delete('minPrice')

      if (priceToApplied !== null) next.set('maxPrice', String(priceToApplied))
      else next.delete('maxPrice')

      if (safePage > 1) next.set('page', String(safePage))
      else next.delete('page')

      return next
    }, { replace: true })
  }, [sortBy, priceFromApplied, priceToApplied, safePage, setSearchParams])

  useEffect(() => {
    let mounted = true

    async function fetchCatalogCategories() {
      try {
        const response = await api.get<CategorySummary[]>('/products/categories')

        if (!mounted) return
        setAllCategories(response.data)
      } catch {
        if (mounted) {
          setAllCategories([])
        }
      }
    }

    void fetchCatalogCategories()
    return () => {
      mounted = false
    }
  }, [])

  const categories = useMemo(() => allCategories, [allCategories])

  function toggleCategory(category: string) {
    const nextCategories = selectedCategories.includes(category)
      ? selectedCategories.filter((c) => c !== category)
      : [...selectedCategories, category]

    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      if (nextCategories.length > 0) {
        newParams.set('category', nextCategories.join(','))
      } else {
        newParams.delete('category')
      }
      newParams.delete('page')
      return newParams
    })
  }

  function applyPriceFilter() {
    const from = priceFromInput.trim() ? Number(priceFromInput) : null
    const to = priceToInput.trim() ? Number(priceToInput) : null

    let normalizedFrom = from !== null && Number.isFinite(from) ? Math.max(0, from) : null
    let normalizedTo = to !== null && Number.isFinite(to) ? Math.max(0, to) : null

    if (normalizedFrom !== null && normalizedTo !== null && normalizedFrom > normalizedTo) {
      const temp = normalizedFrom
      normalizedFrom = normalizedTo
      normalizedTo = temp
      setPriceFromInput(String(normalizedFrom))
      setPriceToInput(String(normalizedTo))
    }

    setPriceFromApplied(normalizedFrom)
    setPriceToApplied(normalizedTo)
    setPage(1)
  }

  function applyQuickPrice(min: number | null, max: number | null) {
    setPriceFromInput(min !== null ? String(min) : '')
    setPriceToInput(max !== null ? String(max) : '')
    setPriceFromApplied(min)
    setPriceToApplied(max)
    setPage(1)
  }

  function clearFilters() {
    setPriceFromInput('')
    setPriceToInput('')
    setPriceFromApplied(null)
    setPriceToApplied(null)
    setSortBy('popular')
    setPage(1)

    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('category')
      next.delete('sort')
      next.delete('minPrice')
      next.delete('maxPrice')
      next.delete('page')
      return next
    })
  }

  function goToPage(nextPage: number) {
    const normalized = Math.min(Math.max(1, nextPage), totalPages)
    setPage(normalized)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const activeFilterTags = [
    ...selectedCategories.map((category) => ({
      key: `category-${category}`,
      label: category,
      onRemove: () => toggleCategory(category),
    })),
    ...(priceFromApplied !== null || priceToApplied !== null
      ? [
          {
            key: 'price',
            label: `Giá: ${priceFromApplied !== null ? formatVnd(String(priceFromApplied)) : '0đ'} - ${priceToApplied !== null ? formatVnd(String(priceToApplied)) : 'Không giới hạn'}`,
            onRemove: () => applyQuickPrice(null, null),
          },
        ]
      : []),
    ...(sortBy !== 'popular'
      ? [
          {
            key: 'sort',
            label:
              sortBy === 'newest'
                ? 'Sắp xếp: Mới nhất'
                : sortBy === 'price-asc'
                  ? 'Sắp xếp: Giá thấp'
                  : 'Sắp xếp: Giá cao',
            onRemove: () => setSortBy('popular'),
          },
        ]
      : []),
  ]

  const pageNumbers = useMemo(() => {
    const pages: number[] = []
    const start = Math.max(1, safePage - 2)
    const end = Math.min(totalPages, safePage + 2)

    for (let i = start; i <= end; i += 1) {
      pages.push(i)
    }

    if (!pages.includes(1)) pages.unshift(1)
    if (!pages.includes(totalPages)) pages.push(totalPages)

    return [...new Set(pages)]
  }, [safePage, totalPages])

  const pageStart = total === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const pageEnd = Math.min(safePage * PAGE_SIZE, total)

  const activeQuickPrice =
    priceFromApplied === null && priceToApplied === null
      ? 'all'
      : priceFromApplied === null && priceToApplied === 300000
        ? 'u300'
        : priceFromApplied === 300000 && priceToApplied === 600000
          ? '300-600'
          : priceFromApplied === 600000 && priceToApplied === 900000
            ? '600-900'
            : priceFromApplied === 900000 && priceToApplied === null
              ? '900+'
              : 'custom'

  function quickPriceClass(key: string) {
    return (
      'rounded-full border px-3 py-1.5 text-xs font-semibold transition ' +
      (activeQuickPrice === key
        ? 'border-[var(--brand)] bg-orange-50 text-[var(--brand)]'
        : 'border-gray-200 text-gray-600 hover:border-[var(--brand)] hover:text-[var(--brand)]')
    )
  }

  return (
    <div className="flex flex-col gap-6 md:flex-row">
      {/* Sidebar Filter */}
      <aside className="w-full shrink-0 md:w-64">
        <div className="sticky top-24 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between border-b pb-3 text-sm font-bold uppercase">
            <span className="flex items-center gap-2">
              <Filter size={16} /> Bộ lọc tìm kiếm
            </span>
            {(selectedCategories.length > 0 || priceFromApplied !== null || priceToApplied !== null || sortBy !== 'popular') && (
              <button
                onClick={clearFilters}
                className="text-[11px] font-semibold normal-case text-[var(--brand)] hover:text-[var(--brand-hover)]"
              >
                Xóa lọc
              </button>
            )}
          </div>

          <div className="mb-5">
            <h3 className="mb-2 text-sm font-semibold">Theo Danh Mục</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              {categories.length === 0 ? (
                <li className="text-xs text-gray-400">Chưa có danh mục.</li>
              ) : (
                categories.map((category) => (
                  <li key={category.slug}>
                    <label className="flex cursor-pointer items-center gap-2 hover:text-[var(--brand)]">
                      <input
                        type="checkbox"
                        className="accent-[var(--brand)]"
                        checked={selectedCategories.includes(category.name)}
                        onChange={() => toggleCategory(category.name)}
                      />
                      {category.name} <span className="text-xs text-gray-400">({category.count})</span>
                    </label>
                  </li>
                ))
              )}
            </ul>
          </div>
          
          <div className="mb-5 border-t border-gray-100 pt-4">
            <h3 className="mb-3 text-sm font-semibold">Mức Giá Nhanh</h3>
            <div className="mb-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => applyQuickPrice(null, null)} className={quickPriceClass('all')}>
                Tất cả
              </button>
              <button type="button" onClick={() => applyQuickPrice(null, 300000)} className={quickPriceClass('u300')}>
                Dưới 300k
              </button>
              <button type="button" onClick={() => applyQuickPrice(300000, 600000)} className={quickPriceClass('300-600')}>
                300k - 600k
              </button>
              <button type="button" onClick={() => applyQuickPrice(600000, 900000)} className={quickPriceClass('600-900')}>
                600k - 900k
              </button>
              <button type="button" onClick={() => applyQuickPrice(900000, null)} className={quickPriceClass('900+')}>
                Trên 900k
              </button>
            </div>
            <h3 className="mb-3 text-sm font-semibold">Khoảng Giá Tùy Chỉnh</h3>
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="Từ"
                value={priceFromInput}
                onChange={(event) => setPriceFromInput(event.target.value)}
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded outline-none focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] transition"
              />
              <span className="text-gray-400">-</span>
              <input
                type="number"
                placeholder="Đến"
                value={priceToInput}
                onChange={(event) => setPriceToInput(event.target.value)}
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded outline-none focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] transition"
              />
            </div>
            <div className="mt-4 flex gap-2">
              <button
                onClick={applyPriceFilter}
                className="w-full rounded bg-[var(--brand)] py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[var(--brand-hover)]"
              >
                ÁP DỤNG
              </button>
              <button
                onClick={() => applyQuickPrice(null, null)}
                className="rounded border border-gray-300 px-3 text-sm font-semibold text-gray-600 transition hover:border-gray-400"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Grid */}
      <main className="flex-1">
        <div className="mb-4 rounded border border-gray-200 bg-white px-4 py-3 text-sm shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="mr-1 flex items-center gap-1.5 font-medium text-gray-600">
                <SlidersHorizontal size={14} /> Sắp xếp theo
              </span>
              <button
                onClick={() => setSortBy('popular')}
                className={
                  'rounded-sm px-4 py-2 font-medium shadow-sm transition ' +
                  (sortBy === 'popular'
                    ? 'bg-[var(--brand)] text-white'
                    : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50')
                }
              >
                Phổ Biến
              </button>
              <button
                onClick={() => setSortBy('newest')}
                className={
                  'rounded-sm px-4 py-2 font-medium shadow-sm transition ' +
                  (sortBy === 'newest'
                    ? 'bg-[var(--brand)] text-white'
                    : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50')
                }
              >
                Mới Nhất
              </button>
              <button
                onClick={() => setSortBy('price-asc')}
                className={
                  'rounded-sm px-4 py-2 font-medium shadow-sm transition ' +
                  (sortBy === 'price-asc'
                    ? 'bg-[var(--brand)] text-white'
                    : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50')
                }
              >
                Giá thấp
              </button>
              <button
                onClick={() => setSortBy('price-desc')}
                className={
                  'rounded-sm px-4 py-2 font-medium shadow-sm transition ' +
                  (sortBy === 'price-desc'
                    ? 'bg-[var(--brand)] text-white'
                    : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50')
                }
              >
                Giá cao
              </button>
            </div>
            <span className="text-xs text-gray-500">
              Hiển thị {pageStart}-{pageEnd} trên {total} sản phẩm
            </span>
          </div>

          {activeFilterTags.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
              {activeFilterTags.map((tag) => (
                <button
                  key={tag.key}
                  type="button"
                  onClick={tag.onRemove}
                  className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-medium text-[var(--brand)]"
                >
                  {tag.label}
                  <X size={12} />
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-10 text-center text-gray-500">Đang tải...</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded border border-gray-200 bg-white py-20 shadow-sm">
            <SearchX size={64} strokeWidth={1} className="mb-4 text-gray-300" />
            <p className="mb-5 text-lg text-gray-600">Không tìm thấy sản phẩm phù hợp.</p>
            <button
              onClick={clearFilters}
              className="rounded border border-[var(--brand)] px-6 py-2 font-semibold text-[var(--brand)] transition hover:bg-[var(--brand)] hover:text-white"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {items.map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded border border-gray-200 bg-white px-4 py-3">
              <p className="text-sm text-gray-600">
                Trang <span className="font-semibold text-gray-900">{safePage}</span> / {totalPages}
              </p>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => goToPage(safePage - 1)}
                  disabled={safePage === 1}
                  className="rounded border border-gray-300 px-3 py-1.5 text-sm text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Trước
                </button>

                {pageNumbers.map((pageNumber, index) => {
                  const prev = pageNumbers[index - 1]
                  const shouldShowGap = prev !== undefined && pageNumber - prev > 1

                  return (
                    <div key={pageNumber} className="flex items-center gap-1">
                      {shouldShowGap && <span className="px-1 text-gray-400">...</span>}
                      <button
                        onClick={() => goToPage(pageNumber)}
                        className={
                          'rounded border px-3 py-1.5 text-sm transition ' +
                          (pageNumber === safePage
                            ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                            : 'border-gray-300 text-gray-700 hover:bg-gray-50')
                        }
                      >
                        {pageNumber}
                      </button>
                    </div>
                  )
                })}

                <button
                  onClick={() => goToPage(safePage + 1)}
                  disabled={safePage === totalPages}
                  className="rounded border border-gray-300 px-3 py-1.5 text-sm text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Sau
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function ProductCard({ item }: { item: Product }) {
  const displayPrice = getCardDisplayPrice(item)
  const rating = Math.max(0, Math.min(5, Math.round(item.averageRating ?? 0)))
  const reviewsCount = item.reviewsCount ?? 0

  return (
    <Link to={`/products/${item.id}`} className="bg-white rounded overflow-hidden border border-gray-100 hover:border-[var(--brand)] transition group flex flex-col h-full relative">
      <div className="relative aspect-square overflow-hidden bg-gray-50">
        {item.imageUrl ? <img src={item.imageUrl} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" loading="lazy" /> : null}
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
