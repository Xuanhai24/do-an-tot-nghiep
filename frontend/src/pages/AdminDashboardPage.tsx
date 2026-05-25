import { useEffect, useMemo, useState } from 'react'

import { api, getStoredUser } from '@/lib/api'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'

export type AdminOverviewResponse = {
  metrics: {
    usersCount: number
    productsCount: number
    activeProductsCount: number
    ordersCount: number
    paidOrdersCount: number
    revenuePaid: number | string
  }
  chartData: {
    revenue: Array<{ day: string, revenue: number, orders: number }>
    status: Array<{ name: string, value: number }>
  }
  latestOrders: any[]
}

const initialData: AdminOverviewResponse = {
  metrics: {
    usersCount: 0,
    productsCount: 0,
    activeProductsCount: 0,
    ordersCount: 0,
    paidOrdersCount: 0,
    revenuePaid: '0',
  },
  chartData: {
    revenue: [],
    status: []
  },
  latestOrders: [],
}

const orderStatusLabelMap: Record<string, string> = {
  pending: 'Chờ xử lý',
  paid: 'Đã thanh toán',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
}

const paymentStatusLabelMap: Record<string, string> = {
  unpaid: 'Chưa thanh toán',
  paid: 'Đã thanh toán',
  failed: 'Thanh toán lỗi',
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverviewResponse>(initialData)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  const isAdmin = getStoredUser()?.role === 'admin'

  useEffect(() => {
    async function loadOverview() {
      if (!isAdmin) {
        setLoading(false)
        setMessage('Bạn cần quyền admin để xem dashboard.')
        return
      }

      try {
        const response = await api.get<AdminOverviewResponse>('/admin/overview')
        setData(response.data)
      } catch {
        setMessage('Không thể tải dashboard. Kiểm tra quyền admin và đăng nhập.')
      } finally {
        setLoading(false)
      }
    }

    void loadOverview()
  }, [isAdmin])

  const cards = useMemo(
    () => [
      { label: 'Người dùng', value: data.metrics.usersCount.toLocaleString('vi-VN') },
      { label: 'Sản phẩm', value: data.metrics.productsCount.toLocaleString('vi-VN') },
      { label: 'Sản phẩm đang bán', value: data.metrics.activeProductsCount.toLocaleString('vi-VN') },
      { label: 'Tổng đơn hàng', value: data.metrics.ordersCount.toLocaleString('vi-VN') },
      { label: 'Đơn đã thanh toán', value: data.metrics.paidOrdersCount.toLocaleString('vi-VN') },
      {
        label: 'Doanh thu đã thu',
        value: `${Number(data.metrics.revenuePaid).toLocaleString('vi-VN')} VND`,
      },
    ],
    [data.metrics],
  )

  return (
    <section className="space-y-4">
      {loading && <p className="text-sm text-[var(--muted)]">Đang tải dữ liệu dashboard...</p>}
      {!loading && message && <p className="text-sm text-[var(--brand-strong)]">{message}</p>}

      {!loading && !message && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => (
              <article key={card.label} className="surface-card rounded-2xl p-4 shadow-sm border border-gray-100">
                <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">{card.label}</p>
                <p className="mt-2 text-2xl font-bold text-gray-900">{card.value}</p>
              </article>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
             <div className="lg:col-span-2 surface-card rounded-2xl p-5 shadow-sm border border-gray-100">
               <h3 className="text-lg font-semibold mb-4">Biểu đồ doanh thu 7 ngày</h3>
               <div className="h-64 w-full">
                 <ResponsiveContainer width="100%" height="100%">
                   <AreaChart data={data.chartData?.revenue || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                     <defs>
                       <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                         <stop offset="5%" stopColor="#EA580C" stopOpacity={0.3}/>
                         <stop offset="95%" stopColor="#EA580C" stopOpacity={0}/>
                       </linearGradient>
                     </defs>
                     <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                     <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} dy={10} />
                     <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} dx={-10} tickFormatter={(val: number) => `${val / 1000000}tr`} />
                     <Tooltip 
                       contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)' }}
                       formatter={(value) => {
                         const amount = Number(value ?? 0)
                         return [new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount), 'Doanh thu']
                       }}
                     />
                     <Area type="monotone" dataKey="revenue" stroke="#EA580C" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
                   </AreaChart>
                 </ResponsiveContainer>
               </div>
             </div>

             <div className="surface-card rounded-2xl p-5 shadow-sm border border-gray-100">
               <h3 className="text-lg font-semibold mb-4">Trạng thái đơn hàng</h3>
               <div className="h-64 w-full">
                 <ResponsiveContainer width="100%" height="100%">
                   <BarChart data={data.chartData?.status || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                     <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                     <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#6B7280' }} dy={10} />
                     <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} />
                     <Tooltip 
                       contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)' }}
                       cursor={{ fill: '#F3F4F6' }}
                     />
                     <Bar dataKey="value" fill="#111827" radius={[4, 4, 0, 0]} />
                   </BarChart>
                 </ResponsiveContainer>
               </div>
             </div>
          </div>

          <div className="surface-card rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Đơn hàng gần đây</h3>
              <span className="text-xs text-[var(--muted)]">Top {data.latestOrders.length}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-[var(--muted)]">
                    <th className="px-2 py-2">Mã đơn</th>
                    <th className="px-2 py-2">Khách hàng</th>
                    <th className="px-2 py-2">Tổng tiền</th>
                    <th className="px-2 py-2">Trạng thái</th>
                    <th className="px-2 py-2">Thanh toán</th>
                    <th className="px-2 py-2">Ngày tạo</th>
                  </tr>
                </thead>
                <tbody>
                  {data.latestOrders.map((order) => (
                    <tr key={order.id} className="border-b border-slate-200/70 last:border-0">
                      <td className="px-2 py-3 font-medium">{order.id.slice(0, 8)}</td>
                      <td className="px-2 py-3">
                        <p className="font-medium">{order.user.fullName}</p>
                        <p className="text-xs text-[var(--muted)]">{order.user.email}</p>
                      </td>
                      <td className="px-2 py-3">{Number(order.totalAmount).toLocaleString('vi-VN')} VND</td>
                      <td className="px-2 py-3">{orderStatusLabelMap[order.status] ?? order.status}</td>
                      <td className="px-2 py-3">{paymentStatusLabelMap[order.paymentStatus] ?? order.paymentStatus}</td>
                      <td className="px-2 py-3">{new Date(order.createdAt).toLocaleString('vi-VN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
