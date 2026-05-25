import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/lib/api'
import { getTopCategories } from '@/lib/recommendations'
import type { Product, ProductListResponse } from '@/types/models'
import {
  Truck,
  Gift,
  RefreshCw,
  Headphones,
  ChevronRight,
  Star,
  ShieldCheck,
  Sparkles,
  Clock3,
  BadgePercent,
} from 'lucide-react'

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

export default function HomePage() {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([])
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([])
  const [recommendedLoading, setRecommendedLoading] = useState(false)
  const [recommendedCategories, setRecommendedCategories] = useState<string[]>([])
  
  useEffect(() => {
    async function fetchProducts() {
      try {
        const res = await api.get<ProductListResponse>('/products')
        setFeaturedProducts(res.data.items.slice(0, 8))
      } catch (err) {
        console.error(err)
      }
    }
    fetchProducts()
  }, [])

  useEffect(() => {
    async function fetchRecommendations() {
      const categories = getTopCategories(3)
      setRecommendedCategories(categories)
      if (categories.length === 0) return

      setRecommendedLoading(true)
      try {
        const res = await api.get<ProductListResponse>('/products', {
          params: {
            category: categories.join(','),
            pageSize: 8,
            sort: 'popular',
          },
        })
        setRecommendedProducts(res.data.items)
      } catch {
        setRecommendedProducts([])
      } finally {
        setRecommendedLoading(false)
      }
    }

    void fetchRecommendations()
  }, [])

  return (
    <div className="space-y-12 pb-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-gray-900">
        <img
          src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1800&fit=crop"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
          alt="Hero"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-black/20" />
        <div className="relative z-10 grid min-h-[360px] gap-8 px-6 py-10 md:min-h-[460px] md:grid-cols-2 md:px-12 md:py-14">
          <div className="flex flex-col justify-center">
            <span className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur">
              <Sparkles size={14} /> Bộ sưu tập mùa mới
            </span>
            <h1 className="text-3xl font-extrabold leading-tight text-white md:text-5xl">
              Định Hình Phong Cách Riêng, Mặc Chất Mỗi Ngày
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-gray-200 md:text-base">
              Crazybone chọn lọc những thiết kế dễ mặc nhưng vẫn nổi bật, giúp bạn tự tin trong
              công việc, gặp gỡ bạn bè và những dịp quan trọng.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="rounded-md bg-[var(--brand)] px-7 py-3 text-sm font-bold text-white transition hover:bg-[var(--brand-hover)]"
              >
                Mua sắm ngay
              </Link>
              <Link
                to="/products?sort=newest"
                className="rounded-md border border-white/50 px-7 py-3 text-sm font-bold text-white transition hover:bg-white/10"
              >
                Khám phá hàng mới
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 self-end md:gap-4">
            {[
              { label: 'Mẫu mới mỗi tuần', value: '120+' },
              { label: 'Khách hàng hài lòng', value: '25K+' },
              { label: 'Đổi trả linh hoạt', value: '30 ngày' },
              { label: 'Tư vấn trực tuyến', value: '08:00 - 22:00' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-white/20 bg-white/10 p-4 text-white backdrop-blur">
                <p className="text-2xl font-extrabold md:text-3xl">{stat.value}</p>
                <p className="mt-1 text-xs text-gray-200 md:text-sm">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature highlight */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
        {[
          { title: 'Miễn phí vận chuyển', desc: 'Đơn từ 500k', icon: <Truck className="text-[var(--brand)]" size={32} /> },
          { title: 'Quà tặng hấp dẫn', desc: 'Cho đơn hàng mới', icon: <Gift className="text-[var(--brand)]" size={32} /> },
          { title: 'Đổi trả miễn phí', desc: 'Trong vòng 30 ngày', icon: <RefreshCw className="text-[var(--brand)]" size={32} /> },
          { title: 'Hỗ trợ tận tâm', desc: '08:00 - 22:00 mỗi ngày', icon: <Headphones className="text-[var(--brand)]" size={32} /> },
        ].map((feat, i) => (
          <div key={i} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className="mb-3">{feat.icon}</div>
            <div>
              <h3 className="font-bold text-sm">{feat.title}</h3>
              <p className="text-xs text-gray-500">{feat.desc}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Style collections */}
      <section className="rounded-2xl border border-gray-100 bg-white p-5 md:p-6">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand)]">Phong cách đề xuất</p>
            <h2 className="mt-1 text-2xl font-extrabold text-gray-900">Chọn nhanh theo gu mặc</h2>
          </div>
          <Link to="/products" className="flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-[var(--brand)]">
            Tất cả sản phẩm <ChevronRight size={16} />
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: 'Tối giản công sở',
              description: 'Áo sơ mi, quần đứng phom và tông màu trung tính lịch sự.',
              image: 'https://images.unsplash.com/photo-1617137968427-85924c800a22?w=1000&fit=crop',
              link: '/products?category=ao%20so%20mi',
            },
            {
              title: 'Năng động cuối tuần',
              description: 'Áo thun, jeans và sneaker cho lịch trình thoải mái cả ngày.',
              image: 'https://images.unsplash.com/photo-1514996937319-344454492b37?w=1000&fit=crop',
              link: '/products?category=ao%20thun',
            },
            {
              title: 'Lớp ngoài ấn tượng',
              description: 'Blazer, khoác nhẹ giúp set đồ có điểm nhấn chuyên nghiệp.',
              image: 'https://images.unsplash.com/photo-1593032465171-8bd0f4e6a7f5?w=1000&fit=crop',
              link: '/products?category=ao%20khoac',
            },
          ].map((collection) => (
            <Link key={collection.title} to={collection.link} className="group overflow-hidden rounded-xl border border-gray-100 bg-gray-50">
              <div className="aspect-[4/3] overflow-hidden">
                <img src={collection.image} alt={collection.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              </div>
              <div className="p-4">
                <h3 className="text-lg font-bold text-gray-900 group-hover:text-[var(--brand)]">{collection.title}</h3>
                <p className="mt-1 text-sm text-gray-600">{collection.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      {recommendedCategories.length > 0 && (
        <section>
          <div className="mb-5 flex items-center justify-between border-b border-[var(--brand)] bg-white p-4 font-bold">
            <div>
              <h2 className="text-xl uppercase text-[var(--brand)]">Gợi ý theo lịch sử duyệt</h2>
              <p className="mt-1 text-xs font-medium text-gray-500">
                Dựa trên các danh mục bạn đã xem gần đây: {recommendedCategories.join(', ')}
              </p>
            </div>
            <Link to="/products" className="text-sm text-gray-500 hover:text-[var(--brand)] flex items-center gap-1">
              Xem thêm <ChevronRight size={16} />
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
      )}

      {/* Featured Products */}
      <section>
        <div className="mb-5 flex items-center justify-between border-b border-[var(--brand)] bg-white p-4 font-bold">
          <h2 className="text-xl uppercase text-[var(--brand)]">Gợi ý hôm nay</h2>
          <Link to="/products" className="text-sm text-gray-500 hover:text-[var(--brand)] flex items-center gap-1">
            Xem thêm <ChevronRight size={16} />
          </Link>
        </div>
        
        {featuredProducts.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {featuredProducts.map((item) => (
              <ProductCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="text-center py-10 text-gray-500 bg-white">Đang tải sản phẩm...</div>
        )}
      </section>

      {/* Experience row */}
      <section className="grid gap-4 md:grid-cols-4">
        {[
          {
            title: 'Cam kết chính hãng',
            desc: 'Sản phẩm rõ nguồn gốc, chất liệu được kiểm soát trước khi lên kệ.',
            icon: <ShieldCheck className="text-[var(--brand)]" size={24} />,
          },
          {
            title: 'Đóng gói cẩn thận',
            desc: 'Từng đơn hàng được đóng gói sạch, đẹp và bảo quản khi vận chuyển.',
            icon: <Gift className="text-[var(--brand)]" size={24} />,
          },
          {
            title: 'Giao nhanh linh hoạt',
            desc: 'Theo dõi trạng thái đơn hàng minh bạch, cập nhật liên tục.',
            icon: <Clock3 className="text-[var(--brand)]" size={24} />,
          },
          {
            title: 'Ưu đãi thành viên',
            desc: 'Tích điểm và nhận mã giảm giá đặc biệt cho khách hàng thân thiết.',
            icon: <BadgePercent className="text-[var(--brand)]" size={24} />,
          },
        ].map((item) => (
          <article key={item.title} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className="mb-3">{item.icon}</div>
            <h3 className="text-sm font-bold text-gray-900">{item.title}</h3>
            <p className="mt-1 text-sm leading-6 text-gray-600">{item.desc}</p>
          </article>
        ))}
      </section>

      {/* Editorial */}
      <section className="rounded-2xl border border-gray-100 bg-white p-5 md:p-6">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand)]">Lookbook</p>
            <h2 className="mt-1 text-2xl font-extrabold text-gray-900">Góc phối đồ từ Crazybone</h2>
          </div>
          <Link to="/faq" className="text-sm font-semibold text-gray-600 hover:text-[var(--brand)]">
            Cần tư vấn phối đồ?
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: 'Đi làm 5 ngày không lặp outfit',
              image: 'https://images.unsplash.com/photo-1445205170230-053b83016050?w=1000&fit=crop',
            },
            {
              title: 'Set đồ cà phê cuối tuần dễ ứng dụng',
              image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1000&fit=crop',
            },
            {
              title: 'Mặc đẹp khi trời chuyển mùa',
              image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&fit=crop',
            },
          ].map((article) => (
            <div key={article.title} className="group relative overflow-hidden rounded-xl">
              <img src={article.image} alt={article.title} className="h-64 w-full object-cover transition duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-black/10" />
              <p className="absolute bottom-3 left-3 right-3 text-sm font-bold text-white md:text-base">{article.title}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="rounded-2xl border border-[var(--brand)] bg-orange-50 p-6 md:p-8">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand)]">Đặc quyền thành viên</p>
            <h2 className="mt-1 text-2xl font-extrabold text-gray-900">Đăng ký tài khoản để nhận ưu đãi độc quyền</h2>
            <p className="mt-2 text-sm text-gray-700">
              Theo dõi đơn hàng thuận tiện, lưu sản phẩm yêu thích và nhận mã giảm giá theo tháng.
            </p>
          </div>
          <Link
            to="/register"
            className="rounded-md bg-[var(--brand)] px-7 py-3 text-sm font-bold text-white transition hover:bg-[var(--brand-hover)]"
          >
            Tạo tài khoản ngay
          </Link>
        </div>
      </section>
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
