export default function TermsPage() {
  return (
    <section className="rounded-2xl px-0 py-6 md:py-8">
      <h2 className="text-2xl font-bold">Điều khoản sử dụng</h2>
      <div className="mt-4 space-y-6 text-sm leading-7 text-[var(--muted)]">
        <article>
          <h3 className="text-base font-bold text-gray-900">1. Phạm vi áp dụng</h3>
          <p className="mt-1">
            Điều khoản này áp dụng cho tất cả người dùng truy cập website Crazybone, bao gồm khách
            tham quan, khách hàng đăng ký tài khoản và khách hàng thực hiện giao dịch mua hàng.
          </p>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">2. Tài khoản và thông tin người dùng</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Người dùng cam kết cung cấp thông tin đúng, đầy đủ và cập nhật khi đăng ký.</li>
            <li>Người dùng chịu trách nhiệm bảo mật thông tin đăng nhập và các hoạt động trên tài khoản.</li>
            <li>
              Crazybone có quyền tạm khóa hoặc từ chối phục vụ nếu phát hiện thông tin giả mạo,
              hành vi gian lận hoặc vi phạm pháp luật.
            </li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">3. Giá bán, sản phẩm và tồn kho</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Giá hiển thị trên website là giá bán lẻ tại thời điểm đặt hàng.</li>
            <li>Thông tin sản phẩm (ảnh, mô tả, kích cỡ, màu sắc) có thể có sai số nhỏ do hiển thị màn hình.</li>
            <li>
              Trong trường hợp lỗi hiển thị giá hoặc hết hàng đột xuất, Crazybone sẽ chủ động liên hệ
              để xác nhận lại phương án xử lý trước khi giao hàng.
            </li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">4. Đặt hàng và thanh toán</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Đơn hàng chỉ được xem là hoàn tất khi người dùng nhận được xác nhận từ hệ thống.</li>
            <li>Crazybone hỗ trợ COD và VNPay; mọi giao dịch thanh toán phải tuân thủ quy định của đơn vị cung cấp.</li>
            <li>
              Crazybone có quyền từ chối các đơn hàng có dấu hiệu bất thường (spam, gian lận, lạm dụng mã giảm giá).
            </li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">5. Giao hàng, hủy đơn và đổi trả</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Thời gian giao hàng là dự kiến và có thể thay đổi do thời tiết, vận chuyển hoặc khu vực giao nhận.</li>
            <li>Người dùng có thể yêu cầu hủy đơn khi đơn chưa chuyển sang trạng thái giao hàng.</li>
            <li>Chính sách đổi trả thực hiện theo nội dung tại trang Chính sách Đổi trả của website.</li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">6. Quyền sở hữu trí tuệ</h3>
          <p className="mt-1">
            Toàn bộ nội dung trên website (giao diện, hình ảnh, mô tả, logo, nhãn hiệu, dữ liệu)
            thuộc quyền sở hữu của Crazybone hoặc đối tác hợp pháp. Nghiêm cấm sao chép, phát hành,
            sử dụng cho mục đích thương mại khi chưa có sự đồng ý bằng văn bản.
          </p>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">7. Giới hạn trách nhiệm</h3>
          <p className="mt-1">
            Crazybone không chịu trách nhiệm cho thiệt hại gián tiếp phát sinh từ việc người dùng sử
            dụng website sai mục đích, cung cấp thông tin sai lệch, hoặc do các sự kiện bất khả kháng
            ngoài khả năng kiểm soát hợp lý.
          </p>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">8. Điều chỉnh điều khoản</h3>
          <p className="mt-1">
            Crazybone có thể cập nhật điều khoản theo từng thời kỳ để phù hợp với quy định pháp luật
            và mô hình vận hành. Phiên bản mới có hiệu lực kể từ thời điểm được công bố trên website.
          </p>
        </article>
      </div>
    </section>
  )
}
