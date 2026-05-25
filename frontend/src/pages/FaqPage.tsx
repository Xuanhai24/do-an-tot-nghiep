import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'

import { api } from '@/lib/api'
import type { CreateSupportCenterRequestResponse } from '@/types/models'

type SupportForm = {
  fullName: string
  email: string
  phone: string
  topic: string
  orderCode: string
  message: string
}

const initialForm: SupportForm = {
  fullName: '',
  email: '',
  phone: '',
  topic: 'Đơn hàng',
  orderCode: '',
  message: '',
}

export default function FaqPage() {
  const [form, setForm] = useState<SupportForm>(initialForm)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [ticketCode, setTicketCode] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  function bindField<K extends keyof SupportForm>(key: K, value: SupportForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      setSubmitting(true)
      setErrorMessage('')

      const response = await api.post<CreateSupportCenterRequestResponse>('/support-center/requests', {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        topic: form.topic,
        orderCode: form.orderCode,
        message: form.message,
      })

      setTicketCode(response.data.ticketCode)
      setSubmitted(true)
      setForm(initialForm)
    } catch {
      setErrorMessage('Không thể gửi yêu cầu hỗ trợ. Vui lòng thử lại sau ít phút.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-orange-100 bg-gradient-to-r from-orange-50 to-white p-6 md:p-8">
        <h2 className="text-3xl font-extrabold text-gray-900">Trung tâm hỗ trợ Crazybone</h2>
        <p className="mt-2 text-sm text-gray-600">
          Gửi yêu cầu hỗ trợ, tra cứu đơn hàng và xem thời gian xử lý tiêu chuẩn của chúng tôi.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <a href="tel:19006868" className="rounded-lg border border-orange-200 bg-white px-4 py-2 font-semibold text-[var(--brand)]">
            Hotline: 1900 6868
          </a>
          <a href="mailto:support@crazybone.vn" className="rounded-lg border border-orange-200 bg-white px-4 py-2 font-semibold text-[var(--brand)]">
            support@crazybone.vn
          </a>
          <Link to="/orders" className="rounded-lg border border-orange-200 bg-white px-4 py-2 font-semibold text-[var(--brand)]">
            Tra cứu đơn hàng
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <article className="rounded-2xl border border-gray-200 bg-white p-6">
          <h3 className="text-xl font-bold text-gray-900">Gửi yêu cầu hỗ trợ</h3>
          <p className="mt-1 text-sm text-gray-500">Đội ngũ CSKH sẽ phản hồi trong giờ làm việc.</p>

          {submitted && (
            <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
              Đã ghi nhận yêu cầu của bạn. Mã hỗ trợ: <strong>{ticketCode}</strong>
            </div>
          )}

          {errorMessage && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMessage}
            </div>
          )}

          <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-semibold text-gray-700">Họ và tên</label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => bindField('fullName', e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-orange-100"
                  placeholder="Nguyễn Văn A"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-gray-700">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => bindField('email', e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-orange-100"
                  placeholder="ban@email.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-semibold text-gray-700">Số điện thoại</label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => bindField('phone', e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-orange-100"
                  placeholder="09xx xxx xxx"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-gray-700">Chủ đề</label>
                <select
                  value={form.topic}
                  onChange={(e) => bindField('topic', e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-orange-100"
                >
                  <option value="Đơn hàng">Đơn hàng</option>
                  <option value="Đổi trả">Đổi trả</option>
                  <option value="Thanh toán">Thanh toán</option>
                  <option value="Tài khoản">Tài khoản</option>
                  <option value="Sản phẩm">Sản phẩm</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-gray-700">Mã đơn hàng (nếu có)</label>
              <input
                type="text"
                value={form.orderCode}
                onChange={(e) => bindField('orderCode', e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-orange-100"
                placeholder="VD: 1042"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-gray-700">Nội dung cần hỗ trợ</label>
              <textarea
                required
                rows={5}
                value={form.message}
                onChange={(e) => bindField('message', e.target.value)}
                className="w-full resize-none rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-orange-100"
                placeholder="Mô tả chi tiết vấn đề bạn đang gặp phải..."
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[var(--brand)] px-6 py-3 text-sm font-bold text-white transition hover:bg-[var(--brand-hover)]"
            >
              {submitting ? 'ĐANG GỬI...' : 'GỬI YÊU CẦU HỖ TRỢ'}
            </button>
          </form>
        </article>

        <article className="space-y-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-6">
            <h3 className="text-lg font-bold text-gray-900">Thời gian xử lý tiêu chuẩn</h3>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                    <th className="px-2 py-2">Loại yêu cầu</th>
                    <th className="px-2 py-2">SLA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  <tr>
                    <td className="px-2 py-2">Tra cứu đơn hàng</td>
                    <td className="px-2 py-2 font-semibold">Trong 15 phút</td>
                  </tr>
                  <tr>
                    <td className="px-2 py-2">Đổi/trả sản phẩm</td>
                    <td className="px-2 py-2 font-semibold">Trong 24 giờ</td>
                  </tr>
                  <tr>
                    <td className="px-2 py-2">Lỗi thanh toán</td>
                    <td className="px-2 py-2 font-semibold">Trong 2 giờ</td>
                  </tr>
                  <tr>
                    <td className="px-2 py-2">Khiếu nại dịch vụ</td>
                    <td className="px-2 py-2 font-semibold">Trong 48 giờ</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6">
            <h3 className="text-lg font-bold text-gray-900">Câu hỏi nhanh</h3>
            <div className="mt-3 space-y-4 text-sm leading-7 text-gray-700">
              <p><strong>1. Tôi có thể thanh toán bằng cách nào?</strong> Bạn có thể thanh toán COD hoặc VNPay.</p>
              <p><strong>2. Làm sao để theo dõi đơn hàng?</strong> Truy cập mục Đơn hàng trong tài khoản của bạn.</p>
              <p><strong>3. Tôi có thể hủy đơn không?</strong> Liên hệ hotline trước khi đơn chuyển sang trạng thái giao hàng.</p>
            </div>
          </div>
        </article>
      </div>
    </section>
  )
}
