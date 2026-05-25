import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <section className="surface-card rounded-2xl p-6 text-center md:p-10">
      <p className="text-sm font-semibold text-[var(--muted)]">Lỗi 404</p>
      <h2 className="mt-2 text-3xl font-bold">Không tìm thấy trang</h2>
      <p className="mt-3 text-sm text-[var(--muted)]">
        Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi.
      </p>
      <Link
        to="/"
        className="mt-5 inline-block rounded-xl bg-[var(--brand)] px-5 py-3 text-sm font-semibold text-white"
      >
        Về trang chủ
      </Link>
    </section>
  )
}
