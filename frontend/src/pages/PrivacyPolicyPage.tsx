export default function PrivacyPolicyPage() {
  return (
    <section className="rounded-2xl px-0 py-6 md:py-8">
      <h2 className="text-2xl font-bold">Chính sách bảo mật</h2>
      <div className="mt-4 space-y-6 text-sm leading-7 text-[var(--muted)]">
        <article>
          <h3 className="text-base font-bold text-gray-900">1. Mục tiêu và phạm vi</h3>
          <p className="mt-1">
            Crazybone cam kết bảo vệ dữ liệu cá nhân của khách hàng theo quy định pháp luật hiện
            hành. Chính sách này giải thích cách chúng tôi thu thập, sử dụng, lưu trữ và bảo vệ
            thông tin khi bạn sử dụng website.
          </p>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">2. Dữ liệu được thu thập</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Thông tin định danh: họ tên, email, số điện thoại, địa chỉ nhận hàng.</li>
            <li>Thông tin giao dịch: sản phẩm đã mua, lịch sử đơn hàng, phương thức thanh toán.</li>
            <li>Thông tin kỹ thuật: địa chỉ IP, loại trình duyệt, thiết bị, hành vi sử dụng website.</li>
            <li>Dữ liệu hỗ trợ khách hàng: nội dung chat, phản hồi, yêu cầu hỗ trợ khi bạn gửi.</li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">3. Mục đích sử dụng dữ liệu</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Xử lý đơn hàng, vận chuyển, xác nhận thanh toán và chăm sóc sau bán.</li>
            <li>Cung cấp hỗ trợ kỹ thuật, giải quyết khiếu nại và phản hồi yêu cầu người dùng.</li>
            <li>Nâng cao trải nghiệm mua sắm, đề xuất sản phẩm phù hợp, tối ưu chất lượng dịch vụ.</li>
            <li>Gửi thông tin khuyến mãi nếu bạn đồng ý nhận thông báo từ Crazybone.</li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">4. Chia sẻ dữ liệu với bên thứ ba</h3>
          <p className="mt-1">
            Crazybone chỉ chia sẻ dữ liệu cần thiết với các đối tác vận hành như đơn vị thanh toán,
            đơn vị vận chuyển và nhà cung cấp dịch vụ hạ tầng để phục vụ đơn hàng. Chúng tôi không
            bán hoặc trao đổi dữ liệu cá nhân của bạn cho mục đích thương mại trái phép.
          </p>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">5. Cookie và công nghệ theo dõi</h3>
          <p className="mt-1">
            Website có thể sử dụng cookie để ghi nhớ phiên đăng nhập, giỏ hàng và cá nhân hóa nội
            dung. Bạn có thể điều chỉnh cài đặt cookie trong trình duyệt; tuy nhiên, việc tắt cookie
            có thể ảnh hưởng đến một số chức năng của website.
          </p>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">6. Lưu trữ và bảo mật thông tin</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Dữ liệu được lưu trữ trên hệ thống có kiểm soát truy cập và nhật ký theo dõi hoạt động.</li>
            <li>Mật khẩu người dùng được mã hóa, thông tin nhạy cảm được bảo vệ theo tiêu chuẩn kỹ thuật phù hợp.</li>
            <li>Thông tin được lưu trong thời gian cần thiết cho mục đích vận hành và nghĩa vụ pháp lý.</li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">7. Quyền của người dùng</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Yêu cầu truy cập, chỉnh sửa hoặc cập nhật thông tin cá nhân.</li>
            <li>Yêu cầu giới hạn xử lý hoặc xóa dữ liệu theo điều kiện pháp luật áp dụng.</li>
            <li>Hủy đăng ký nhận email marketing bất cứ lúc nào.</li>
          </ul>
        </article>

        <article>
          <h3 className="text-base font-bold text-gray-900">8. Liên hệ về dữ liệu cá nhân</h3>
          <p className="mt-1">
            Nếu bạn có câu hỏi liên quan đến chính sách bảo mật hoặc muốn thực hiện quyền dữ liệu cá
            nhân, vui lòng liên hệ qua email <strong>support@crazybone.vn</strong> hoặc hotline{' '}
            <strong>1900 6868</strong>.
          </p>
        </article>
      </div>
    </section>
  )
}
