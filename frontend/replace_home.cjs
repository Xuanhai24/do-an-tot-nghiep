const fs = require('fs');

const homeCode = `import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/lib/api'
import type { Product, ProductListResponse } from '@/types/models'
import { Truck, Gift, RefreshCw, Headphones, ChevronRight } from 'lucide-react'

function formatVnd(price: string): string {
  const parsed = Number(price)
  if (Number.isNaN(parsed)) return price
  return parsed.toLocaleString('vi-VN') + 'đ'
}

export default function HomePage() {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([])
  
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

  return (
    <div className="space-y-8">
      {/* Banner */}
      <section className="bg-gray-900 rounded-lg overflow-hidden flex items-center relative h-[300px] md:h-[400px]">
        <img src="https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?w=1600&fit=crop" className="absolute inset-0 w-full h-full object-cover opacity-60" alt="Banner" />
        <div className="relative z-10 px-8 py-10 md:px-16 text-white w-full md:w-2/3">
          <span className="text-[var(--brand)] font-bold bg-white px-3 py-1 rounded-full text-xs uppercase tracking-wider mb-4 inline-block">Mùa Hè Sôi Động</span>
          <h1 className="text-3xl md:text-5xl font-extrabold mb-4 leading-tight">Thời Trang Mới Nhất 2026</h1>
          <p className="text-gray-200 mb-6 md:text-lg">Tỏa sáng phong cách riêng của bạn với bộ sưu tập độc quyền tại Crazybone.</p>
          <Link to="/products" className="bg-[var(--brand)] text-white px-8 py-3 rounded-md font-bold hover:bg-[var(--brand-hover)] transition inline-block">
            Mua Sắm Ngay
          </Link>
        </div>
      </section>

      {/* Feature highlight */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { title: 'Miễn phí vận chuyển', desc: 'Đơn từ 500k', icon: <Truck className="text-[var(--brand)]" size={32} /> },
          { title: 'Quà tặng hấp dẫn', desc: 'Cho đơn hàng mới', icon: <Gift className="text-[var(--brand)]" size={32} /> },
          { title: 'Đổi trả miễn phí', desc: 'Trong vòng 30 ngày', icon: <RefreshCw className="text-[var(--brand)]" size={32} /> },
          { title: 'Hỗ trợ 24/7', desc: 'Hotline & AI Stylist', icon: <Headphones className="text-[var(--brand)]" size={32} /> },
        ].map((feat, i) => (
          <div key={i} className="bg-white p-4 rounded-lg flex items-center gap-4 border border-gray-100">
            <div>{feat.icon}</div>
            <div>
              <h3 className="font-bold text-sm">{feat.title}</h3>
              <p className="text-xs text-gray-500">{feat.desc}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Featured Products */}
      <section>
        <div className="flex justify-between items-center mb-4 bg-white p-4 font-bold border-b-2 border-[var(--brand)]">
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
    </div>
  )
}

function ProductCard({ item }: { item: Product }) {
  return (
    <Link to={\`/products/\${item.id}\`} className="bg-white rounded overflow-hidden border border-gray-100 hover:border-[var(--brand)] hover:-translate-y-1 transition duration-300 group flex flex-col h-full relative">
      <div className="relative aspect-[1/1] bg-gray-50 overflow-hidden">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No Image</div>
        )}
      </div>
      <div className="p-3 flex-1 flex flex-col">
        <h3 className="text-sm text-gray-800 line-clamp-2 mb-1 group-hover:text-[var(--brand)]">{item.name}</h3>
        <div className="mt-auto flex items-center justify-between">
          <span className="font-bold text-[var(--brand)] text-base">{formatVnd(item.price)}</span>
          <span className="text-[10px] text-gray-500">Đã bán {Math.floor(Math.random() * 100) + 10}</span>
        </div>
      </div>
    </Link>
  )
}
`

fs.writeFileSync('src/pages/HomePage.tsx', homeCode);
console.log('Done HomePage');
