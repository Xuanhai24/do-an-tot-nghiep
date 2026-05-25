import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { api } from '@/lib/api'
import type { ShippingFeeConfig } from '@/types/models'

type ConfigFormState = {
  flatFee: string
  freeShippingThreshold: string
  codExtraFee: string
  isActive: boolean
  note: string
}

function formatVnd(value: number): string {
  return `${value.toLocaleString('vi-VN')} VND`
}

export default function AdminShippingConfigPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<ConfigFormState>({
    flatFee: '30000',
    freeShippingThreshold: '500000',
    codExtraFee: '0',
    isActive: true,
    note: '',
  })

  async function loadConfig() {
    try {
      setLoading(true)
      const response = await api.get<ShippingFeeConfig>('/admin/shipping-config')
      const config = response.data

      setForm({
        flatFee: String(Number(config.flatFee ?? 0)),
        freeShippingThreshold:
          config.freeShippingThreshold === null ? '' : String(Number(config.freeShippingThreshold)),
        codExtraFee: String(Number(config.codExtraFee ?? 0)),
        isActive: Boolean(config.isActive),
        note: config.note ?? '',
      })
    } catch {
      toast.error('Không thể tải cấu hình phí vận chuyển.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadConfig()
  }, [])

  function toNonNegativeNumber(value: string): number | null {
    if (value.trim() === '') return null
    const parsed = Number(value)
    if (!Number.isFinite(parsed) || parsed < 0) return null
    return parsed
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()

    const flatFee = toNonNegativeNumber(form.flatFee)
    const codExtraFee = toNonNegativeNumber(form.codExtraFee)
    const freeShippingThreshold =
      form.freeShippingThreshold.trim() === '' ? null : toNonNegativeNumber(form.freeShippingThreshold)

    if (flatFee === null) {
      toast.error('Phí giao hàng cơ bản không hợp lệ.')
      return
    }

    if (codExtraFee === null) {
      toast.error('Phụ phí COD không hợp lệ.')
      return
    }

    if (form.freeShippingThreshold.trim() !== '' && freeShippingThreshold === null) {
      toast.error('Ngưỡng miễn phí vận chuyển không hợp lệ.')
      return
    }

    try {
      setSaving(true)
      await api.patch('/admin/shipping-config', {
        flatFee,
        codExtraFee,
        freeShippingThreshold,
        isActive: form.isActive,
        note: form.note.trim() || null,
      })
      toast.success('Đã lưu cấu hình vận chuyển.')
      await loadConfig()
    } catch {
      toast.error('Không thể lưu cấu hình vận chuyển.')
    } finally {
      setSaving(false)
    }
  }

  const previewFlatFee = Number(form.flatFee) || 0
  const previewCodExtraFee = Number(form.codExtraFee) || 0
  const previewThreshold = form.freeShippingThreshold.trim() ? Number(form.freeShippingThreshold) || 0 : null

  return (
    <section className="space-y-6">
      <div className="surface-card rounded-2xl p-6 shadow-sm border border-gray-100">
        <h2 className="text-2xl font-bold">Cấu hình phí vận chuyển</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Thiết lập mức phí giao hàng chung, ngưỡng miễn phí ship và phụ phí COD.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <form onSubmit={handleSave} className="surface-card rounded-2xl p-6 shadow-sm border border-gray-100 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Kích hoạt cấu hình phí ship</label>
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="accent-[var(--brand)]"
              />
              Áp dụng tính phí vận chuyển theo cấu hình này
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phí giao hàng cơ bản (VND)</label>
              <input
                type="number"
                min={0}
                value={form.flatFee}
                onChange={(e) => setForm((prev) => ({ ...prev, flatFee: e.target.value }))}
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-right"
                disabled={loading || saving}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phụ phí COD (VND)</label>
              <input
                type="number"
                min={0}
                value={form.codExtraFee}
                onChange={(e) => setForm((prev) => ({ ...prev, codExtraFee: e.target.value }))}
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-right"
                disabled={loading || saving}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Ngưỡng miễn phí vận chuyển (VND)
            </label>
            <input
              type="number"
              min={0}
              value={form.freeShippingThreshold}
              onChange={(e) => setForm((prev) => ({ ...prev, freeShippingThreshold: e.target.value }))}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-right"
              placeholder="Để trống nếu không áp dụng miễn phí ship"
              disabled={loading || saving}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Ghi chú</label>
            <textarea
              value={form.note}
              onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5"
              rows={3}
              placeholder="Ví dụ: áp dụng toàn quốc, trừ khu vực đặc biệt"
              disabled={loading || saving}
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading || saving}
              className="px-5 py-2.5 rounded-xl bg-[var(--brand)] text-white font-medium hover:bg-[var(--brand-hover)] transition disabled:opacity-60"
            >
              {saving ? 'Đang lưu...' : 'Lưu cấu hình'}
            </button>
          </div>
        </form>

        <aside className="surface-card rounded-2xl p-6 shadow-sm border border-gray-100 h-fit">
          <h3 className="text-lg font-semibold">Xem nhanh cấu hình</h3>
          <div className="mt-4 space-y-3 text-sm">
            <p className="flex justify-between gap-3">
              <span className="text-gray-500">Trạng thái:</span>
              <span className={form.isActive ? 'font-semibold text-green-700' : 'font-semibold text-gray-500'}>
                {form.isActive ? 'Đang bật' : 'Đang tắt'}
              </span>
            </p>
            <p className="flex justify-between gap-3">
              <span className="text-gray-500">Phí giao hàng cơ bản:</span>
              <span className="font-semibold">{formatVnd(previewFlatFee)}</span>
            </p>
            <p className="flex justify-between gap-3">
              <span className="text-gray-500">Phụ phí COD:</span>
              <span className="font-semibold">{formatVnd(previewCodExtraFee)}</span>
            </p>
            <p className="flex justify-between gap-3">
              <span className="text-gray-500">Ngưỡng miễn phí ship:</span>
              <span className="font-semibold">
                {previewThreshold === null ? 'Không áp dụng' : formatVnd(previewThreshold)}
              </span>
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600 leading-5">
            Nếu đơn hàng đạt ngưỡng miễn phí ship, hệ thống có thể bỏ phí giao hàng cơ bản ở bước thanh toán.
            Phụ phí COD được cộng thêm khi khách chọn thanh toán khi nhận hàng.
          </div>
        </aside>
      </div>
    </section>
  )
}
