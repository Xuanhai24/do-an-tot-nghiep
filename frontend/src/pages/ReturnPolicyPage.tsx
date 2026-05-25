export default function ReturnPolicyPage() {
  return (
    <section className="rounded-2xl px-0 py-6 md:py-8">
      <h2 className="text-2xl font-bold">Chính sách đổi trả</h2>
      <div className="mt-4 space-y-3 text-sm leading-7 text-[var(--muted)]">
        <article>
          <h3 className="text-base font-bold text-gray-900">1. Thời hạn đổi trả</h3>
          <p className="mt-1">
            Khách hàng có thể yêu cầu đổi/trả trong vòng <strong>30 ngày</strong> kể từ ngày nhận hàng,
            áp dụng cho đơn mua tại website/app chính thức của Crazybone.
          </p>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">2. Điều kiện áp dụng</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Sản phẩm còn nguyên tem mác, chưa qua sử dụng, chưa giặt tẩy.</li>
            <li>Không có dấu hiệu hư hỏng do tác động từ phía người dùng.</li>
            <li>Còn đầy đủ phụ kiện/quà tặng kèm theo (nếu có).</li>
            <li>Có mã đơn hàng hoặc thông tin mua hàng hợp lệ để đối soát.</li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">3. Các trường hợp không hỗ trợ đổi trả</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Sản phẩm thuộc danh mục giảm giá sâu hoặc ghi chú không áp dụng đổi trả.</li>
            <li>Sản phẩm bị bẩn, rách, biến dạng hoặc mất tem do người dùng gây ra.</li>
            <li>Yêu cầu gửi sau thời hạn 30 ngày kể từ ngày nhận hàng.</li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">4. Quy trình đổi trả</h3>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>Liên hệ CSKH qua hotline hoặc email, cung cấp mã đơn và lý do đổi/trả.</li>
            <li>Nhận hướng dẫn đóng gói và gửi hàng về kho tiếp nhận của Crazybone.</li>
            <li>Bộ phận kỹ thuật kiểm tra tình trạng sản phẩm trong 1 - 3 ngày làm việc.</li>
            <li>Hoàn tất đổi size/màu hoặc hoàn tiền theo phương thức thanh toán ban đầu.</li>
          </ol>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">5. Chi phí vận chuyển đổi trả</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Miễn phí 100% nếu lỗi phát sinh từ nhà sản xuất hoặc giao sai sản phẩm.</li>
            <li>
              Trường hợp đổi size/màu theo nhu cầu cá nhân, khách hàng có thể thanh toán phí vận chuyển
              theo chính sách tại thời điểm xử lý.
            </li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">6. Thời gian hoàn tiền</h3>
          <p className="mt-1">
            Sau khi yêu cầu trả hàng được duyệt, thời gian hoàn tiền dự kiến từ 3 - 7 ngày làm việc,
            tùy theo phương thức thanh toán và quy trình đối soát của ngân hàng/đơn vị trung gian.
          </p>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">7. Kênh hỗ trợ</h3>
          <p className="mt-1">
            Nếu bạn cần hỗ trợ đổi trả nhanh, vui lòng liên hệ hotline <strong>1900 6868</strong>
            {' '}hoặc email <strong>support@crazybone.vn</strong>.
          </p>
        </article>
      </div>
    </section>
  )
}
