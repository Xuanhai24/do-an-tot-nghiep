type ViewedProduct = {
  id: string
  category?: string | null
  gender?: string | null
  viewedAt: string
}

const viewedProductsKey = 'crazybone_viewed_products'
const maxViewedItems = 40

function readViewedProducts(): ViewedProduct[] {
  if (typeof window === 'undefined') return []
  const raw = localStorage.getItem(viewedProductsKey)
  if (!raw) return []

  try {
    const parsed = JSON.parse(raw) as ViewedProduct[]
    return parsed
      .filter((item) => Boolean(item.id) && Boolean(item.viewedAt))
      .sort((a, b) => new Date(b.viewedAt).getTime() - new Date(a.viewedAt).getTime())
  } catch {
    return []
  }
}

function writeViewedProducts(items: ViewedProduct[]) {
  if (typeof window === 'undefined') return
  localStorage.setItem(viewedProductsKey, JSON.stringify(items))
}

export function trackViewedProduct(input: { id: string; category?: string | null; gender?: string | null }) {
  if (!input.id) return
  const current = readViewedProducts().filter((item) => item.id !== input.id)
  const next: ViewedProduct = {
    id: input.id,
    category: input.category ?? null,
    gender: input.gender ?? null,
    viewedAt: new Date().toISOString(),
  }

  writeViewedProducts([next, ...current].slice(0, maxViewedItems))
}

export function getTopCategories(limit = 3): string[] {
  const views = readViewedProducts().slice(0, 20)
  const scores = new Map<string, number>()

  views.forEach((view, index) => {
    if (!view.category) return
    const weight = Math.max(1, 20 - index)
    scores.set(view.category, (scores.get(view.category) ?? 0) + weight)
  })

  return Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([category]) => category)
}

export function getRecentViewedProductIds(limit = 8): string[] {
  return readViewedProducts()
    .slice(0, limit)
    .map((item) => item.id)
}
