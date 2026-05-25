export default function ShippingPolicyPage() {
  return (
    <section className="rounded-2xl px-0 py-6 md:py-8">
      <h2 className="text-2xl font-bold">Giao hàng & Nhận hàng</h2>
      <div className="mt-4 space-y-6 text-sm leading-7 text-[var(--muted)]">
        <article>
          <h3 className="text-base font-bold text-gray-900">1. Phạm vi giao hàng</h3>
          <p className="mt-1">
            Crazybone hỗ trợ giao hàng toàn quốc thông qua các đối tác vận chuyển uy tín. Một số
            khu vực đặc thù (hải đảo, vùng xa) có thể phát sinh thời gian giao lâu hơn so với dự kiến.
          </p>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">2. Thời gian xử lý và giao hàng</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Đơn hàng được xử lý trong vòng 24 giờ làm việc kể từ khi xác nhận thanh toán/thông tin.</li>
            <li>Khu vực nội thành: 1 - 2 ngày làm việc.</li>
            <li>Khu vực tỉnh/thành khác: 3 - 5 ngày làm việc.</li>
            <li>Ngày lễ, cao điểm sale hoặc thời tiết xấu có thể ảnh hưởng tiến độ giao thực tế.</li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">3. Phí vận chuyển</h3>
          <p className="mt-1">
            Phí vận chuyển được hệ thống tính tự động theo địa chỉ nhận hàng và hiển thị tại bước
            checkout trước khi bạn xác nhận đặt đơn. Các chương trình miễn phí vận chuyển (nếu có)
            sẽ được áp dụng theo điều kiện từng thời điểm.
          </p>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">4. Quy trình nhận hàng</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Người nhận kiểm tra ngoại quan gói hàng trước khi xác nhận đã nhận.</li>
            <li>Nếu có dấu hiệu móp méo, rách niêm phong, vui lòng chụp ảnh hiện trạng tại thời điểm nhận.</li>
            <li>Giữ lại hóa đơn/biên nhận giao hàng để hỗ trợ đổi trả hoặc xử lý khiếu nại.</li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">5. Trường hợp giao hàng không thành công</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Đơn vị vận chuyển sẽ liên hệ tối đa nhiều lần theo chính sách đối tác giao nhận.</li>
            <li>Nếu không liên hệ được người nhận, đơn có thể chuyển trạng thái giao thất bại và hoàn về kho.</li>
            <li>
              Crazybone sẽ hỗ trợ tạo lại đơn mới nếu sản phẩm còn tồn và người mua có nhu cầu nhận lại.
            </li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">6. Hỗ trợ giao hàng</h3>
          <p className="mt-1">
            Mọi thắc mắc liên quan đến vận chuyển, vui lòng liên hệ hotline <strong>1900 6868</strong>
            {' '}hoặc email <strong>support@crazybone.vn</strong> để được hỗ trợ nhanh nhất.
          </p>
        </article>
      </div>
    </section>
  )
}
