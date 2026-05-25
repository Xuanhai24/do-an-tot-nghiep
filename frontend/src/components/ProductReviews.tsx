import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { api } from '@/lib/api'

type UserInfo = {
  fullName: string
  avatar?: string | null
}

type RatingImage = {
  id: string
  url: string
}

type ProductRating = {
  id: string
  rating: number
  comment?: string | null
  createdAt: string
  adminReply?: string | null
  adminRepliedAt?: string | null
  adminResponder?: string | null
  user: UserInfo
  images?: RatingImage[]
}

type ProductReviewsProps = {
  productId: string
}

export default function ProductReviews({ productId }: ProductReviewsProps) {
  const [ratings, setRatings] = useState<ProductRating[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Form State
  const [myRating, setMyRating] = useState(5)
  const [hoverRating, setHoverRating] = useState(0)
  const [comment, setComment] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [previewUrls, setPreviewUrls] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [submitMessage, setSubmitMessage] = useState('')
  const [submitError, setSubmitError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    async function fetchRatings() {
      try {
        setLoading(true)
        const response = await api.get(`/products/${productId}`)
        const data = response.data as { ratings?: ProductRating[] }
        setRatings(data.ratings ?? [])
      } catch {
        setError('Không tải được đánh giá.')
      } finally {
        setLoading(false)
      }
    }
    void fetchRatings()
  }, [productId])

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    if (files.length === 0) return

    // Max 5 files total
    const combined = [...selectedFiles, ...files].slice(0, 5)
    setSelectedFiles(combined)

    // Generate preview URLs
    const previews = combined.map((f) => URL.createObjectURL(f))
    // Revoke old ones
    previewUrls.forEach((u) => URL.revokeObjectURL(u))
    setPreviewUrls(previews)
  }

  function removeFile(index: number) {
    URL.revokeObjectURL(previewUrls[index])
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setSubmitMessage('')
    setSubmitError('')

    try {
      // Step 1: Upload images if any
      let imageUrls: string[] = []
      if (selectedFiles.length > 0) {
        const formData = new FormData()
        selectedFiles.forEach((file) => formData.append('files', file))
        const uploadRes = await api.post<{ urls: string[] }>('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        imageUrls = uploadRes.data.urls
      }

      // Step 2: Create rating with image URLs
      const payload: any = {
        productId,
        rating: myRating,
        comment: comment.trim() || undefined,
      }
      if (imageUrls.length > 0) {
        // URLs are already relative like /uploads/xxx.jpg — proxied by Vite
        payload.images = imageUrls
      }

      await api.post('/ratings', payload)
      setSubmitMessage('Đã gửi đánh giá thành công!')
      setComment('')
      setMyRating(5)
      setSelectedFiles([])
      previewUrls.forEach((u) => URL.revokeObjectURL(u))
      setPreviewUrls([])

      // Reload ratings
      const res = await api.get(`/products/${productId}`)
      setRatings((res.data as any).ratings ?? [])
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 403)
          setSubmitError('Bạn chỉ có thể đánh giá sản phẩm đã mua và nhận hàng.')
        else if (err.response?.status === 409)
          setSubmitError('Bạn đã đánh giá sản phẩm này rồi.')
        else if (err.response?.status === 401)
          setSubmitError('Vui lòng đăng nhập để đánh giá.')
        else setSubmitError('Có lỗi xảy ra khi gửi đánh giá.')
      } else {
        setSubmitError('Lỗi hệ thống.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  // Compute average rating stats
  const avgRating = ratings.length > 0
    ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length
    : 0
  const starCounts = [0, 0, 0, 0, 0]
  ratings.forEach((r) => { starCounts[r.rating - 1]++ })

  return (
    <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
      <h3 className="text-xl font-extrabold tracking-tight">Đánh giá sản phẩm</h3>

      {/* Rating Summary */}
      {ratings.length > 0 && (
        <div className="mt-5 flex flex-col gap-6 rounded-xl bg-slate-50 p-5 sm:flex-row sm:items-center">
          <div className="text-center sm:min-w-[120px]">
            <p className="text-4xl font-black text-[var(--brand)]">{avgRating.toFixed(1)}</p>
            <div className="mt-1 flex justify-center text-lg text-[var(--brand)]">
              {'★'.repeat(Math.round(avgRating))}
              {'☆'.repeat(5 - Math.round(avgRating))}
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">{ratings.length} đánh giá</p>
          </div>
          <div className="flex-1 space-y-1.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = starCounts[star - 1]
              const pct = ratings.length > 0 ? (count / ratings.length) * 100 : 0
              return (
                <div key={star} className="flex items-center gap-2 text-sm">
                  <span className="w-12 shrink-0 text-right font-medium text-slate-600">{star} sao</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[var(--brand)] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-xs text-[var(--muted)]">{count}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Review List */}
      <div className="mt-6 flex flex-col gap-4">
        {loading ? (
          <p className="text-sm text-[var(--muted)]">Đang tải đánh giá...</p>
        ) : error ? (
          <p className="text-sm text-red-500">{error}</p>
        ) : ratings.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Chưa có đánh giá nào. Hãy là người đầu tiên!</p>
        ) : (
          ratings.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[var(--brand)] to-orange-400 text-sm font-bold text-white">
                  {r.user.fullName[0].toUpperCase()}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-slate-800">{r.user.fullName}</p>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-[var(--brand)]">
                      {'★'.repeat(r.rating)}
                      {'☆'.repeat(5 - r.rating)}
                    </span>
                    <span className="text-xs text-[var(--muted)]">
                      {new Date(r.createdAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>
                </div>
              </div>
              {r.comment && (
                <p className="mt-3 text-sm leading-relaxed text-slate-700">{r.comment}</p>
              )}
              {r.images && r.images.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {r.images.map((img) => (
                    <img
                      key={img.id}
                      src={img.url}
                      className="h-20 w-20 cursor-pointer rounded-lg border border-slate-200 object-cover transition hover:scale-105"
                      alt="Review"
                    />
                  ))}
                </div>
              )}

              {r.adminReply && (
                <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                  <p className="text-xs font-semibold text-emerald-700">
                    Phản hồi từ shop{r.adminResponder ? ` (${r.adminResponder})` : ''}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-emerald-900">{r.adminReply}</p>
                  {r.adminRepliedAt && (
                    <p className="mt-1 text-[11px] text-emerald-700/80">
                      {new Date(r.adminRepliedAt).toLocaleString('vi-VN')}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <hr className="my-8 border-dashed border-slate-200" />

      {/* Write Review Form */}
      <div>
        <h4 className="text-lg font-bold">Viết đánh giá của bạn</h4>
        <form onSubmit={handleSubmit} className="mt-5 max-w-xl space-y-5">
          {/* Star Rating Picker */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">Chọn đánh giá</label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => setMyRating(star)}
                  className="text-3xl transition-transform hover:scale-110"
                >
                  <span
                    className={
                      (hoverRating || myRating) >= star
                        ? 'text-[var(--brand)]'
                        : 'text-slate-300'
                    }
                  >
                    ★
                  </span>
                </button>
              ))}
              <span className="ml-2 self-center text-sm font-medium text-slate-500">
                {myRating}/5
              </span>
            </div>
          </div>

          {/* Comment */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Nhận xét</label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ trải nghiệm của bạn về sản phẩm này..."
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm transition focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/20"
            />
          </div>

          {/* File Upload */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Ảnh đính kèm <span className="text-xs font-normal text-slate-400">(tối đa 5 ảnh, mỗi ảnh ≤ 5MB)</span>
            </label>

            {/* Preview */}
            {previewUrls.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {previewUrls.map((url, i) => (
                  <div key={i} className="group relative">
                    <img
                      src={url}
                      alt={`Preview ${i + 1}`}
                      className="h-20 w-20 rounded-lg border border-slate-200 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={selectedFiles.length >= 5}
              className="flex items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-3 text-sm font-medium text-slate-500 transition hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-40"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              {selectedFiles.length > 0
                ? `Đã chọn ${selectedFiles.length} ảnh — Thêm ảnh`
                : 'Chọn ảnh từ thiết bị'}
            </button>
          </div>

          {submitError && (
            <div className="rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-600">
              {submitError}
            </div>
          )}
          {submitMessage && (
            <div className="rounded-lg bg-green-50 px-4 py-2 text-sm font-medium text-green-600">
              {submitMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-[var(--brand)] px-8 py-3 text-sm font-bold text-white shadow-md transition-all hover:shadow-lg active:scale-[0.98] disabled:opacity-50"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Đang gửi...
              </span>
            ) : (
              'Gửi Đánh Giá'
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
