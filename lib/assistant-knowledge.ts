/**
 * Kho kiến thức của Trợ lý CRM (openspec `crm-assistant`). ĐỔI LUẬT NGHIỆP VỤ HAY GIAO DIỆN THÌ SỬA Ở ĐÂY.
 *
 * - `overview`: ai cũng được gửi cho AI. Chỉ ghi tính năng làm gì, thuộc bộ phận nào; không ghi công thức, tỷ lệ, chỉ tiêu.
 * - `detail`: chỉ gửi khi người hỏi mở được trang `href` (cùng luật với menu) hoặc `open` trả true.
 * - `{nav.customers}` = khoá trong messages/*.json, `{stage.booked}` = trạng thái khách: thay bằng đúng chữ trên màn hình của người hỏi.
 * - Repo công khai: không ghi tên, SĐT, giá bán, khoá.
 */
import { canReviewLeave } from "./leave.ts";
import { canEnter, type Viewer } from "./menu.ts";

export type Topic = {
  id: string;
  /** Trang của tính năng: vừa là link dưới câu trả lời, vừa là điều kiện xem `detail` khi không có `open`. */
  href?: string;
  open?: (v: Viewer) => boolean;
  overview: string;
  detail: string;
};

const everyone = () => true;
const can = (...keys: Viewer["permissions"]) => (v: Viewer) => keys.some((k) => v.permissions.includes(k));
const dept = (...list: string[]) => (v: Viewer) => v.role === "admin" || list.includes(v.department ?? "");

export const TOPICS: readonly Topic[] = [
  {
    id: "general",
    open: everyone,
    overview: "Đăng nhập, tài khoản, chuông thông báo, thời tiết chi nhánh, ngôn ngữ, chọn loại tiền và tỷ giá, cách dùng chung của mọi trang.",
    detail: `
- Menu chỉ hiện trang mà bộ phận của bạn được cấp quyền. Thiếu menu hoặc thấy "{common.noAccessTitle}": nhờ quản trị viên kiểm tra bộ phận và quyền của tài khoản.
- Bấm ảnh đại diện (góc trên bên phải) để mở {auth.myProfile} (đổi tên hiển thị, ảnh), {common.reviewLink}, {common.darkMode}, {common.language} (Việt, Anh, Indonesia), {auth.signOut}. Trên điện thoại các mục này nằm trong {nav.more}.
- {common.reviewLink}: link gửi khách sau khi làm xong để khách đánh giá, một link dùng chung cho mọi khách. Muốn khách khỏi chọn Sales, Master thì dùng link riêng ở trang {nav.bookings}. Điện thoại, iPad: mở bảng chia sẻ để gửi qua WhatsApp; máy tính: tự copy link. Khách không cần đăng nhập: chọn Sales, chọn Master, chấm 1 đến 5 sao cho 3 mục {review.sales}, {review.master}, {review.place}; góp ý không bắt buộc. Chọn người xong mới hiện hàng sao. Trang luôn bằng tiếng Indonesia; khách nước ngoài thì thêm ?lang=en (hoặc ?lang=vi) vào cuối link. Khách không thấy tên một nhân viên: tài khoản đó đang bị khoá, chưa gán đúng bộ phận, hoặc vừa thêm chưa quá 5 phút.
- Quên hoặc muốn đổi mật khẩu: nhờ quản trị viên đặt lại; nhân viên không tự đổi được trong CRM.
- Chuông: có 2 tab {common.notificationPanel.unread} và {common.notificationPanel.read} (20 thông báo đã đọc mới nhất). Bấm vào một thông báo để mở đúng trang; thông báo đó chuyển sang {common.notificationPanel.read}. Chỉ mở chuông thì chưa tính là đã đọc. Muốn xoá hết số ở chuông: bấm {common.notificationPanel.markAllRead}.
- {weather.title}: nút cạnh chuông, hiện thời tiết hôm nay ở khu vực chi nhánh (Kramat Pela, Jakarta Selatan) theo 2 buổi: {weather.morning} (08:00–12:00) và {weather.afternoon} (12:00–20:00), số độ là nhiệt độ cao nhất của buổi. Bấm vào để xem {weather.today} hoặc {weather.tomorrow}, mỗi ngày cũng 2 buổi đó: nhiệt độ thấp nhất đến cao nhất, độ ẩm, thời tiết xấu nhất trong buổi. Nguồn BMKG, cập nhật mỗi 30 phút. Không thấy nút là BMKG đang lỗi, lát sau tải lại trang.
- Bản tiếng Việt viết tắt vài nhãn dài: KH = khách hàng, C.Tiêu = chi tiêu quảng cáo, AOV = trung bình đơn (giá trị trung bình mỗi đơn), C.Nợ = công nợ.
- Mọi bảng có 20 dòng mỗi trang, có ô tìm, bộ lọc và nút {common.clearFilters}. Không thấy dữ liệu thì kiểm tra khoảng ngày đang lọc trước.
- Dữ liệu người khác vừa sửa có thể trễ tối đa 30 giây; tải lại trang là thấy bản mới.
- Dán ảnh: bấm vào ô ảnh rồi Ctrl + V. Ghi chú: Ctrl + Enter để lưu nhanh.
- Điện thoại: mở menu của trình duyệt, chọn "Thêm vào màn hình chính" để dùng CRM như một ứng dụng.
- Ngày giờ trong CRM theo giờ Việt Nam / Jakarta (UTC+7).
- {common.currency}: ô chọn VND / IDR ở thanh trên cùng, cạnh thời tiết. Mặc định Rupiah ở mọi ngôn ngữ; đổi là mọi số tiền chỉ xem đổi theo ngay, lần sau mở vẫn nhớ. Tỷ giá đang dùng hiện cạnh ô chọn (điện thoại: bấm ô chọn để xem), dạng 1.000 Rupiah bằng bao nhiêu đồng, tự cập nhật hằng ngày. Số tiền gốc lưu bằng Rupiah, nên số VND của kỳ cũ cũng đổi nhẹ theo tỷ giá hôm nay; số Rupiah không đổi.
- Ô nhập tiền (có chữ Rp ở đầu ô), số giới hạn cạnh ô nhập, thẻ in và phiếu tour luôn là Rupiah: nhập đúng số Rupiah đã thu, không nhập số VND.
- Trang báo lỗi: bấm {errors.retry} hoặc tải lại. Vẫn lỗi thì chụp màn hình gửi qua {nav.feedback}.
- Báo {serverErrors.forbidden}: việc đó thuộc bộ phận khác hoặc chỉ quản trị viên làm; nếu là việc của bạn thì nhờ quản trị viên kiểm tra quyền của bộ phận.
- Báo {serverErrors.sessionExpired}: đăng nhập đã lâu, tải lại trang rồi đăng nhập lại.`,
  },
  {
    id: "workflow",
    open: everyone,
    overview: "Luồng làm việc chung giữa Telesales, Sales, Master và chăm sóc khách hàng.",
    detail: `
Luồng của một khách:
1. Telesales nhắn tin với khách trên SMAX, đưa khách vào CRM, theo dõi và tạo lịch hẹn.
2. Khách tới cơ sở: Sales đổi lịch sang {appointments.visitStatus.arrived}, tư vấn, bán thẻ liệu trình, thu tiền.
3. Mỗi buổi làm là một tour. Sales tạo hoặc chốt lịch tour, Master nhận tour, chụp ảnh trước / sau và ghi chú.
4. Quản trị viên kiểm tra ảnh rồi xác nhận tour.
5. Telesales / chăm sóc khách hàng hỏi thăm sau buổi làm và nhắc buổi tiếp theo.
Ai làm việc gì:
- Telesales: khách, lịch hẹn, xác nhận lịch, chăm sóc. Không đánh dấu khách đã đến, không bán thẻ.
- Sales: trạng thái khách đến, thẻ, thu tiền, tour.
- Master: nhận tour, ảnh, ghi chú, bán thêm dịch vụ. Không thu tiền.
- Chỉ quản trị viên: huỷ thẻ, duyệt hoàn tiền, xoá khoản thu, xác nhận tour, gán Master cho người khác, quản lý tài khoản và quyền.`,
  },
  {
    id: "profile360",
    open: everyone,
    overview: "Hồ sơ khách 360°: bấm tên khách ở bất kỳ trang nào để xem tổng quan một khách.",
    detail: `
- Bấm tên khách để mở {c360.title}. Các tab: {c360.tabs.overview}, {c360.tabs.portrait}, {c360.tabs.services}, {c360.tabs.photos}, {c360.tabs.messages}, {c360.tabs.timeline}. Mỗi bộ phận thấy khác nhau.
- Quản trị viên, Trưởng nhóm Telesales, Sales, Sales Leader: xem đủ, kể cả tài chính.
- Telesales và chăm sóc khách hàng: xem tin nhắn và sửa được, không xem tiền và ảnh trước / sau.
- Master và Master Leader: chỉ xem; có ảnh trước / sau, không có tiền và tin nhắn. Master chỉ thấy lịch hẹn của mình.
- {c360.messages.ai.run} (tab {c360.tabs.messages}): AI đọc 30 tin gần nhất ở mỗi kênh WhatsApp, Instagram của khách (tìm theo hội thoại đang gắn và SĐT), viết tóm tắt và điền chân dung. Mỗi lần tạo Booking, AI tự làm việc này sau khoảng 1 phút; khách chưa nhắn gì hoặc không có tin mới thì bỏ qua. Khách chưa có bản tóm tắt thì tạo được ngay trong cửa sổ {appointments.messages}, cột {c360.messages.ai.title}.
- Cửa sổ {appointments.messages}: khách có tin ở cả Instagram và WhatsApp (tìm theo SĐT) thì có nút chuyển kênh như IG, WA-4943 ở trên khung chat; {appointments.openSmax} mở đúng hội thoại đang xem. Không thấy nút chuyển là SĐT đó chưa nhắn kênh khác, hoặc SMAX chưa lưu SĐT của hội thoại Instagram.
- {appointments.translateChat} (chỉ có khi giao diện tiếng Việt): AI dịch sát nghĩa từng tin của hội thoại đang xem; bấm {appointments.showOriginal} để xem lại tin gốc. Bản dịch không được lưu, AI có thể dịch sai nên việc quan trọng thì xem bản gốc.
- {c360.portrait.add} (tab {c360.tabs.portrait}): gõ điều khách nói hoặc bạn nhận thấy, AI tự xếp vào đúng mục. Nội dung người nhập luôn được giữ, AI không ghi đè.`,
  },
  {
    id: "customers",
    href: "/customers",
    overview: "{nav.customers}: danh sách khách và trạng thái tư vấn. Đây là trang làm việc của Telesales.",
    detail: `
- Thêm khách: bấm {customers.create}, nhập họ tên, SĐT, {customers.colSource}, trạng thái. Phần lớn khách vào CRM từ form lead trong SMAX, nên tìm trước khi tạo tay.
- Một SĐT chỉ thuộc một khách. Báo SĐT đã thuộc khách khác: tìm số đó và dùng khách có sẵn. Số Indonesia đầu 62 tự đổi thành 0. Báo {appointments.smaxTaken}: hội thoại đó đã có khách trong CRM, tìm khách đó để dùng.
- Khách WhatsApp bắt buộc có SĐT; khách Instagram để trống được.
- {customers.colSource}: có hội thoại SMAX thì lấy theo hội thoại, không sửa tay; khách tạo tay thì bắt buộc chọn.
- Trạng thái khách từ thấp đến cao: {stage.consulting}, {stage.potential}, {stage.consider}, {stage.booked}, {stage.deposited}, {stage.show_up}, {stage.purchase}.
- Chỉ chọn tay được {stage.consulting}, {stage.potential}, {stage.consider}. Còn lại hệ thống tự chuyển: có lịch hẹn chờ thì {stage.booked}; có tiền cọc thì {stage.deposited}; Sales ghi khách đến thì {stage.show_up}; mua thẻ thì {stage.purchase}. Hệ thống chỉ nâng lên, không kéo lùi. Huỷ thẻ không đổi trạng thái khách.
- {stage.potential} và {stage.consider} bắt buộc có {customers.followUpAt} và {customers.serviceCategories}.
- Tiền cọc: nhập số tiền và ảnh chuyển khoản. Không giảm cọc xuống dưới phần đã trừ vào thẻ.
- Xoá khách cần quyền xoá khách (Trưởng nhóm Telesales hoặc quản trị viên).
- Người giới thiệu: chọn trong form khách. Khách đã mua thẻ thì chỉ quản trị viên đổi được.`,
  },
  {
    id: "lead_form",
    open: can("customers.edit"),
    overview: "Form lead trong SMAX: Telesales dùng để đưa khách đang chat vào CRM.",
    detail: `
- Form nằm trong khung bên cạnh hội thoại SMAX, đăng nhập bằng tài khoản CRM. Chỉ Telesales, Trưởng nhóm Telesales và quản trị viên dùng được.
- Form tự nhận ra khách cũ theo hội thoại, sau đó theo SĐT, rồi điền sẵn dữ liệu. Khách mới do người đang đăng nhập phụ trách; khách cũ giữ người phụ trách.
- {leadForm.phone} điền sẵn: hội thoại WhatsApp riêng lấy số đang chat, không lấy số khách gõ trong tin nhắn. Instagram, nhóm WhatsApp, tài khoản ẩn số: lấy số SMAX lưu, cần kiểm tra lại. Khách đã có số trong CRM thì hiện số ở CRM. Khách cho số khác thì vẫn sửa được.
- Chọn ngày hẹn thì trạng thái tự sang {stage.booked}; nhập tiền cọc thì tự sang {stage.deposited}. Vừa chọn {stage.booked} thì bắt buộc có lịch hẹn; vừa chọn {stage.deposited} thì bắt buộc có số tiền.
- {leadForm.voucherGenerate}: lưu khách trước rồi mới tạo. Bấm {leadForm.voucherCopyImage} để dán vào tin nhắn, hoặc {leadForm.voucherDownload}.
- Voucher dùng trong ngày phát giảm 500.000 Rupiah, từ hôm sau giảm 300.000 Rupiah, không hết hạn. Mỗi khách dùng một voucher.
- Báo sai tài khoản hoặc không dùng được form: kiểm tra tài khoản có thuộc bộ phận Telesales không.`,
  },
  {
    id: "potential",
    href: "/customers/potential",
    overview: "{nav.potential}: danh sách khách tiềm năng mà Telesales cần gọi lại.",
    detail: `
- Trang gồm mọi khách {stage.potential} và {stage.consider}, xếp theo giờ hẹn liên hệ lại. Tab: {potential.tab.overdue}, {potential.tab.today}, {potential.tab.upcoming}, {potential.tab.all}.
- Lọc theo khoảng ngày: chọn {potential.byFollowUp} hoặc {customers.colCreated} rồi chọn ngày. Khách chưa đặt {potential.colFollowUp} không hiện khi lọc theo {potential.byFollowUp}. Các ô số liệu phía trên không đổi theo bộ lọc.
- Cách làm: xử lý tab {potential.tab.overdue} trước, rồi {potential.tab.today}. Đọc tin nhắn, liên hệ khách, chọn tình trạng ở cột {potential.colStatus}.
- Khách còn quan tâm hoặc chưa phản hồi: đặt {potential.colFollowUp} mới. Khách đồng ý hẹn: chọn chuyển đổi Booking, form tạo lịch mở ra, lưu xong khách tự rời danh sách.
- Khách sang {stage.booked} trở lên thì lịch nhắc tự xoá.
- Mục tiêu hằng ngày: không còn khách ở {potential.tab.overdue}.`,
  },
  {
    id: "potential_check",
    href: "/customers/potential/analysis",
    open: can("telesales.view"),
    overview: "{potential.view.analysis}: công cụ của Trưởng nhóm Telesales để biết vì sao khách tiềm năng chưa Booking (đặt lịch).",
    detail: `
- Tab {potential.view.analysis} trong {nav.potential}. AI đọc 40 tin nhắn SMAX gần nhất của từng khách {stage.potential} và {stage.consider}, chọn một lý do chính. Khách đã có lịch hẹn thì không hiện ở tab này và không được phân tích; lịch đã huỷ thì coi như chưa có lịch.
- Nhóm: {potentialCheck.groups.book} (khách muốn đặt mà chưa có lịch; ngày khách chốt đã qua thì chuyển sang {potentialCheck.groups.customer}), {potentialCheck.groups.lavian} (chưa trả lời khách, hoặc chưa mời khách chọn ngày), {potentialCheck.groups.customer} (giá, ở xa, thời gian, còn cân nhắc, lo ngại...), {potentialCheck.groups.unknown}, {potentialCheck.groups.unchecked}.
- Bấm nút phân tích để chạy cả danh sách đang lọc. Nút chỉ chạy khách chưa phân tích hoặc đã phân tích quá 24 giờ; muốn chạy lại một khách thì mở chi tiết (icon cạnh tên), bấm {potentialCheck.recheck}. Bấm tên khách để mở {c360.title}.
- Bấm một lý do ở bảng đếm để lọc danh sách. Lọc thêm được theo khoảng ngày, Telesales, tên hoặc SĐT.
- AI có thể sai: mở chi tiết để xem tin nhắn làm căn cứ. Kết quả không đổi trạng thái khách và không nhắn cho khách.`,
  },
  {
    id: "bookings",
    href: "/customers/bookings",
    overview: "{nav.bookings}: nơi Telesales tạo và xác nhận lịch hẹn.",
    detail: `
- Tạo lịch: bấm {bookings.create}, chọn khách (hoặc {appointments.quickCustomer}), chọn ngày giờ, nhóm dịch vụ, Telesales, ghi chú, rồi lưu.
- Một khách không có 2 lịch cùng giờ: báo {appointments.duplicate} thì mở lịch cũ, hoặc chọn giờ khác. Khách đã có lịch trong ngày thì form hỏi lại; khách chỉ đổi giờ thì mở lịch cũ để sửa.
- Tab: {bookings.tab.today}, {bookings.tab.tomorrow}, {bookings.tab.action}, {bookings.tab.all}. Có ô lọc khoảng ngày hẹn; 4 ô số liệu đầu trang luôn tính trên toàn bộ lịch.
- {bookings.tab.action} = lịch từ hôm nay trở đi, khách chưa đến, còn {appointments.bookingStatus.pending} hoặc {appointments.bookingStatus.rescheduled}.
- {appointments.bookingConfirm} do Telesales chọn: {appointments.bookingStatus.pending}, {appointments.bookingStatus.confirmed}, {appointments.bookingStatus.rescheduled}, {appointments.bookingStatus.cancelled}. Khách đã đến thì tự tính là {appointments.bookingStatus.confirmed} và không huỷ / đổi lịch ở cột này.
- Telesales không chọn được {appointments.visitStatus.arrived}: việc đó của Sales tại cơ sở.
- Cột {customers.colSalesStatus}: tình trạng khách tại cơ sở của chính lịch đó, ví dụ {appointments.visitStatus.arrived}, {appointments.visitStatus.purchased}, {appointments.visitStatus.in_progress}, {appointments.visitStatus.no_purchase}. Cột này chỉ xem, Sales đổi ở {nav.appointments}.
- Cột {common.reviewLink}: bấm biểu tượng copy để lấy link đánh giá riêng của lịch đó rồi dán gửi khách. Chỉ lịch đã mua (có thẻ chưa huỷ, chưa hoàn hết tiền) mới có. Khách mở ra thấy sẵn Sales, Master của mình, chỉ cần chấm sao; lịch chưa gán Sales hoặc Master thì khách tự chọn người còn thiếu. Mỗi link gửi được 1 lượt, mở lại sẽ thấy câu cảm ơn.
- Nên gọi xác nhận lịch ngày mai vào buổi chiều hôm trước.`,
  },
  {
    id: "booking_check",
    href: "/customers/bookings/check",
    open: can("telesales.view"),
    overview: "{bookings.view.check}: công cụ của Trưởng nhóm Telesales để rà lại lịch hẹn.",
    detail: `
- Tab {bookings.view.check} trong {nav.bookings}. AI đọc tin nhắn SMAX quanh lúc tạo lịch để xem khách đã chốt ngày chưa.
- Kết quả: {bookingCheck.groups.fake} (khách chưa chốt ngày nào mà vẫn có lịch), {bookingCheck.groups.ask} (tin nhắn chưa đủ, khách chốt ngày khác, khách huỷ hoặc xin dời), {bookingCheck.groups.ok}, {bookingCheck.groups.unchecked}.
- Lọc theo ngày khách hẹn đến hoặc ngày tạo booking. Bấm nút kiểm tra để chạy cả danh sách. Bấm tên khách để mở {c360.title}, bấm icon cạnh tên để xem kết quả kiểm tra.
- AI có thể sai: xem tin nhắn làm căn cứ, rồi Leader tự kết luận {bookingCheck.reviews.real} hoặc {bookingCheck.reviews.fake}. Kết luận của Leader được ưu tiên.
- Kết quả không đổi trạng thái lịch và không đổi số liệu báo cáo. Đổi giờ lịch thì phải kiểm tra lại.`,
  },
  {
    id: "smax_report",
    href: "/customers/smax-report",
    overview: "{nav.smaxReport}: số liệu chuyển đổi hội thoại SMAX của Telesales.",
    detail: `
- Chọn khoảng ngày, lọc Telesales / nguồn, bấm {smaxReport.refresh}. Số liệu tính theo tag trên hội thoại SMAX.
- {smaxReport.card.newCustomers}: hội thoại lần đầu. {smaxReport.card.reEngaged}: khách cũ nhắn lại.
- Tỉ lệ tổng: {smaxReport.rate.bookingTotal}. Khách mới: {smaxReport.rate.bookingNew}. Khách cũ: {smaxReport.rate.bookingOld}.
- {smaxReport.card.showUp} có thể nhiều hơn {smaxReport.card.bookingTotal}: số này gồm cả khách không có tag Booking và khách Booking từ kỳ trước. {smaxConversion.showUpRate} ở bảng {smaxReport.byStaff} chỉ tính khách Booking trong kỳ rồi đến.
- Nhân viên không có số liệu riêng: hội thoại chưa gắn tag tên người đó trên SMAX, hoặc tag mới chưa được thêm vào CRM.`,
  },
  {
    id: "sales_management",
    href: "/appointments",
    overview: "{nav.appointments}: nơi Sales đón khách, theo dõi lịch hẹn trong ngày, tiền và nhân sự của từng lịch.",
    detail: `
- Đầu ca: bấm {appointments.today} để xem khách hẹn hôm nay. Mở lịch bằng biểu tượng ở cột tên khách.
- Trang mặc định lọc hôm nay. Chấm trước tên khách: xanh là khách mới (chưa từng đến trước lịch này), cam là khách cũ (đã đến trước lịch này).
- Ô tìm nhận tên, SĐT hoặc mã thẻ (gõ CB0157 hay chỉ 0157), trong khoảng ngày đang lọc. Tìm thẻ của ngày khác thì bấm {appointments.allDates} trước.
- Khách tới: mở lịch, đổi trạng thái sang {appointments.visitStatus.arrived}, chọn tên bạn ở ô Sales (bắt buộc), bấm {appointments.saveUpdate}.
- Trạng thái: {appointments.visitStatus.waiting}, {appointments.visitStatus.arrived}, {appointments.visitStatus.in_progress} (cần Master hoặc Sales), {appointments.visitStatus.done} (bắt buộc có Master), {appointments.visitStatus.no_purchase} (bắt buộc chọn lý do), {appointments.visitStatus.rescheduled}, {appointments.visitStatus.cancelled}.
- {appointments.visitStatus.purchased}: tự hiện khi lịch {appointments.visitStatus.arrived} đã bán thẻ, không chọn tay; huỷ thẻ hoặc hoàn hết tiền thì về lại {appointments.visitStatus.arrived}, hoàn một phần thì vẫn là {appointments.visitStatus.purchased}. Lịch {appointments.visitStatus.in_progress}, {appointments.visitStatus.done} giữ nguyên tên dù đã có thẻ. Khách mua vẫn tính là khách đã đến trong mọi số liệu; lọc {appointments.visitStatus.arrived} thì ra cả lịch {appointments.visitStatus.purchased}.
- Khách đến, tư vấn xong mà không mua: chọn {appointments.visitStatus.no_purchase} rồi chọn {appointments.noPurchaseReasonLabel}. Chọn {appointments.noPurchaseReason.other} thì phải ghi {appointments.noPurchaseNote}. Lý do hiện như một ghi chú trong {appointments.salesNotesColumn}, kèm người ghi và giờ; muốn sửa thì mở lịch đổi {appointments.noPurchaseReasonLabel}, không xoá riêng ghi chú đó được. Khách vẫn tính là đã đến. Lịch có thẻ thì không chọn được trạng thái này, trừ khi thẻ đã hoàn hết tiền: khách mua rồi mà không làm được thì gửi {cards.refundRequest}, quản trị viên duyệt xong mới đổi trạng thái. Khách đổi ý mua thì đổi lại {appointments.visitStatus.arrived} rồi bán thẻ.
- Sales, Sales Leader, quản trị viên đổi được mọi trạng thái. Master chỉ chọn được {appointments.visitStatus.done}. Telesales chỉ đổi giữa {appointments.visitStatus.waiting}, {appointments.visitStatus.rescheduled}, {appointments.visitStatus.cancelled}.
- Hệ thống tự đổi: bán thẻ thì lịch hôm đó thành {appointments.visitStatus.arrived}; quản trị viên xác nhận tour thì lịch cùng ngày thành {appointments.visitStatus.done}.
- Khách tự tới không có lịch: bấm {appointments.create}, chọn khách hoặc {appointments.quickCustomer}.
- Lịch đã có Sales thì đổi sang người khác được, không để trống lại được.
- {appointments.bookingConfirm} là việc của Telesales.
- Các ô số liệu tính theo bộ lọc đang chọn. Ô chỉ hiện số, không kèm tỉ lệ trên tổng. Hàng trên là tiền, tính cả khách mới lẫn khách cũ. Hàng dưới ({appointments.statNewBooked}, {appointments.statArrived}, {appointments.statPurchases}, {appointments.statCancelled}, {appointments.statRescheduled}, {appointments.statDepositors}) chỉ đếm khách mới; {appointments.statWaiting} nằm trong ô {appointments.statArrived}. {appointments.statDepositors}: số khách có tiền cọc trong các lịch đang lọc, mỗi khách đếm một lần, {appointments.statDepositAmount} là tổng cọc của những khách đó. Khách cũ nằm riêng ở ô {appointments.statOld}, chữ cam: số tiền là {appointments.statBill} từ khách cũ (đã nằm trong ô {appointments.statBill}), {appointments.statOldBooked} là số lịch, {appointments.statOldArrived} là số khách cũ đã đến. {appointments.statPurchases} = lịch đã bán thẻ; {appointments.statAvgOrder} = {appointments.statBill} chia mọi lịch đã bán thẻ, gồm cả khách cũ, nên có thể khác khi tự chia cho ô {appointments.statPurchases}.
- {appointments.statBill} = toàn bộ giá trị thẻ bán ở các lịch đang lọc, kể cả phần còn nợ; {appointments.statUpsales} trong ô này là phần dịch vụ bán thêm vào các thẻ đó (đã nằm trong {appointments.statBill}, bỏ dịch vụ và thẻ đã hoàn). {appointments.statPaid} = tiền đã thu của chính các thẻ đó. {appointments.statDue} là tiền khách còn nợ ở các thẻ đó, luôn bằng {appointments.statBill} trừ {appointments.statPaid}.
- {appointments.statCollected} = mọi tiền nhận trong khoảng ngày đang lọc, theo ngày nhận: tiền cọc, tiền thu ở thẻ, khách trả nợ thẻ cũ, trừ tiền hoàn vào ngày hoàn. Cọc tính một lần vào ngày nhận, khi trừ vào thẻ không tính lại. Vì vậy số này có thể cao hơn hoặc thấp hơn {appointments.statPaid}. Ô này theo ngày, khách và ô tìm kiếm, không theo {appointments.confirmation} và {appointments.bookingConfirm}. Cọc nhận trước 13/12/2026 dùng ngày ước tính (ngày đặt lịch đầu tiên).
- Đổi tên từ 02/01/2027: ô {appointments.statBill} trước đây tên là Doanh thu; ô {appointments.statCollected} trước đây là số nay nằm ở ô {appointments.statPaid}. Trong bảng, thẻ đã trả đủ thì không hiện dòng công nợ.
- Mũi tên tăng, giảm so với kỳ liền trước cùng số ngày, cùng các bộ lọc khác (xem hôm nay thì so với hôm qua). Không hiện khi xem {appointments.allDates}, khi số của kỳ trước bằng 0, và ở {appointments.statDue}, {appointments.statWaiting}, {appointments.statOld}, {appointments.statDepositors}.
- Ô số tiền luôn hiện đủ số; số dài thì chữ tự nhỏ lại cho vừa ô.`,
  },
  {
    id: "cards",
    href: "/cards",
    overview: "{nav.cards}: gói dịch vụ khách mua, gồm số buổi, giá, tiền đã thu và công nợ. Sales bán thẻ và thu tiền.",
    detail: `
Bán thẻ:
1. Khách phải đã đến ({appointments.visitStatus.arrived}) thì nút {appointments.sellCard} mới dùng được.
2. Chọn dịch vụ, chỉnh {cards.sessions} và {cards.price}, nhập {cards.voucher} nếu có rồi bấm {cards.voucherApply}.
3. Xem lại lộ trình tour dự kiến, bấm {cards.confirmSell}. Tiền cọc chưa dùng của khách tự trừ vào thẻ.
- Một lịch hẹn có tối đa một thẻ; bán thêm thì vào thẻ đó bấm {cards.addService}.
- Một thẻ bán được cả mày và môi. Mỗi nhóm dịch vụ chỉ 1 dịch vụ chính; mực, phí Master, sản phẩm không giới hạn.
- Mã thẻ: chữ đầu theo dịch vụ chính (ALIS là mày, BIBIR là môi), thẻ có cả mày và môi là combo, mã bắt đầu bằng CB. Bán thêm môi vào thẻ mày thì mã tự đổi sang CB, số giữ nguyên. Khách đưa bản in mã cũ: tìm theo số trong mã, ví dụ 0157.
- {cards.sendMeta}: giữ tích với khách thật, chỉ bỏ tích khi tạo thẻ thử.
Tiền:
- {cards.value} = tổng giá dịch vụ trừ voucher. {cards.collected} = cọc trừ vào thẻ + các khoản thu. {cards.due} = {cards.value} trừ {cards.collected}.
- Thu tiền: mở thẻ, mục {cards.payments}, nhập số tiền, chọn {cards.method.cash} / {cards.method.bank} / {cards.method.card}, dán ảnh hoá đơn, bấm {cards.addPayment}. Không thu quá công nợ.
- Thu nhầm: chỉ quản trị viên xoá được khoản thu, báo mã thẻ cho họ. Thiếu ảnh thì bổ sung ảnh vào khoản thu sau được.
Voucher:
- Dùng trong ngày phát giảm 500.000 Rupiah, từ hôm sau giảm 300.000 Rupiah, không hết hạn. Mỗi khách một voucher cho các thẻ chưa huỷ.
- Báo {cards.error.voucherInvalid}: gõ sai mã, hoặc mã phát cho khách khác. Xem lại từng ký tự và đúng khách trên thẻ. Mất mã thì tạo lại bằng {cards.voucherIssue}.
- Báo {cards.error.voucherUsed}: khách đã có một thẻ chưa huỷ dùng voucher, nên thẻ này không giảm được nữa.
- Sales tự tạo bằng nút {cards.voucherIssue}, tối đa 30 mã mỗi người mỗi tháng.
Sửa thẻ:
- Khách đổi kỹ thuật (ví dụ Ombre sang Hairstroke) hoặc sai giá: bấm {cards.editItem} ở dòng dịch vụ của thẻ. Chỉ đổi trong cùng nhóm. Master đã nhận tour thì chỉ nâng lên dịch vụ khác có giá cao hơn, tour tự đổi theo; tour {tour.status_confirmed} thì không đổi được. Khách đã làm xong dịch vụ cũ thì bán dịch vụ mới bằng thẻ khác. Giá trị thẻ không được thấp hơn số đã thu.
- Gói bán chung một giá mà nhập hết tiền vào một dòng, hoặc thiếu dịch vụ của gói: bấm {cards.splitPrice} trên thẻ, sửa giá từng dòng, chọn thêm dịch vụ còn thiếu rồi lưu một lần. Chỉ cần tổng cuối không thấp hơn số đã thu. Dịch vụ thêm ở đây không tính Upsale nên tổng không được tăng; khách mua thêm thật thì dùng {cards.addService}. Dòng có tour Master đã nhận thì không đổi giá được.
- Sửa số buổi: nhấp đúp vào số buổi; không nhỏ hơn số buổi đã làm.
- {cards.deleteItem}: chỉ khi dịch vụ chưa có tour thật và thẻ còn dịch vụ khác.
Hoàn và huỷ:
- Hoàn tiền: bấm {cards.refundRequest}, nhập số tiền và lý do, quản trị viên duyệt. Số hoàn không quá số đã thu. Duyệt xong thẻ khoá, công nợ về 0, tour chưa ai nhận bị xoá, không hoàn tác được.
- Huỷ thẻ: chỉ quản trị viên, khi thẻ chưa có tiền thu và chưa có tour Master nhận.
- Mọi thao tác được ghi ở {cards.history.title}. In thẻ: {cards.print}.`,
  },
  {
    id: "tour_sales",
    href: "/cards",
    open: can("cards.edit"),
    overview: "Tạo tour: Sales lên buổi làm từ thẻ liệu trình để Master nhận.",
    detail: `
- Tour luôn thuộc một thẻ. Mở thẻ, mục {cards.journey}, bấm {cards.createTour}, chọn ngày, giờ, dịch vụ. Master nhận được thông báo.
- Hết số buổi thì chỉ quản trị viên tạo thêm được; hoặc tăng số buổi của thẻ trước. Riêng gói Laser Removal (full treatment): Sales cứ chọn trong {cards.createTour}, thẻ tự cộng thêm 1 buổi. Laser Removal (once) thì không.
- Bán thẻ mày / môi xong hệ thống tự lập các tour {tour.status_planned}. Mày: sau Laser 20 ngày, sau Làm mới hoặc Dặm 45 ngày. Môi: mỗi bước 60 ngày. Mí chưa có lộ trình tự động.
- Sửa ngày một tour dự kiến thì các tour dự kiến sau tự dời theo. Tour dự kiến chưa chốt với khách nên Master chưa nhận được.
- {tour.schedule}: gọi khách, chọn ngày rồi chốt; tour chuyển sang {tour.status_pending} cho Master. Phải chốt tour dự kiến sớm nhất của thẻ trước.
- Loại tour (Làm mới, Dặm, Laser, Plasma) chỉ chọn lúc tạo; sai loại thì nhờ quản trị viên sửa.`,
  },
  {
    id: "tour",
    href: "/tour",
    overview: "{nav.tour}: trang làm việc của Master, mỗi tour là một buổi làm dịch vụ. Master nhận tour, chụp ảnh, ghi chú.",
    detail: `
- Trạng thái: {tour.status_planned} (chưa chốt với khách), {tour.status_pending} (chờ Master nhận), {tour.status_claimed} (đã có Master, chờ duyệt), {tour.status_confirmed} (quản trị viên đã duyệt, khoá).
- Nhận tour: tab {tour.tabPending}, bấm {tour.claim}. Ai nhận trước được trước. Chỉ Master nhận được, và không nhận hộ người khác.
- Trên điện thoại, 4 số sau tên khách là 4 số cuối SĐT, để phân biệt khách trùng tên. Bấm cả thẻ tour để mở thẻ liệu trình.
- Trước khi làm: đọc ghi chú của Sales, chân dung khách, ảnh buổi trước (bấm tên khách).
- Trong {tour.tourDetail}: chụp {tour.beforePhotos}, làm xong chụp {tour.afterPhotos} cùng góc; ảnh tự lưu, không có nút lưu. {tour.extraPhotos} chọn được nhiều ảnh.
- Ghi chú: tình trạng da, màu mực, phản ứng của khách, lời dặn. Chỉ người viết xoá được ghi chú của mình.
- Không nhận được tour: tour còn {tour.status_planned} thì chờ Sales chốt lịch với khách; báo {tour.alreadyClaimed} thì Master khác đã nhận trước; báo {tour.cardClosed} thì thẻ không còn hiệu lực, hỏi Sales.
- Báo {tour.forbidden}: tour của Master khác, hoặc vừa có người đổi. Tải lại trang để xem bản mới.
- Nhận nhầm: bấm {tour.release}, chỉ khi tour còn {tour.status_claimed}.
- Bán thêm: mở thẻ của tour bạn đã nhận, bấm {cards.addService}, chọn dịch vụ, số buổi, giá; có thể chọn {cards.sharedSales}. Sales thu tiền phần bán thêm. Master không xem được tiền đã thu và công nợ của khách, cần thì hỏi Sales.
- Tour đã xác nhận bị khoá: muốn sửa ảnh, ghi chú hay loại thì báo quản trị viên.
- Không mở được camera: cho phép trình duyệt dùng camera trong cài đặt điện thoại.
- {tour.tabMine} mặc định hiện tháng này; đổi khoảng ngày để xem tháng khác.`,
  },
  {
    id: "master_pay",
    href: "/tour",
    open: dept("technician", "technician_leader"),
    overview: "Công của Master: tính theo từng tour. Cách tính chỉ Master và quản trị viên xem.",
    detail: `
- Công = giá dịch vụ trong thẻ (sau khi trừ phần voucher) nhân tỷ lệ theo loại tour: {tour.detail_new} 7%, {tour.detail_retouch} 3% mỗi lần, {tour.detail_laser} và {tour.detail_plasma} 0%.
- Ví dụ: dịch vụ 5.000.000 Rupiah không voucher: Làm mới được 350.000, mỗi lần Dặm được 150.000 Rupiah. Màn hình hiện theo {common.currency} chọn ở thanh trên cùng, mặc định là Rupiah.
- Thẻ VIP mày + môi mà một dòng ghi giá 0: tiền tự chia đôi cho hai dịch vụ khi tính công.
- Công hiện ngay khi nhận tour, nhưng chỉ phần {tour.status_confirmed} mới được duyệt. Thiếu ảnh trước / sau có thể bị duyệt chậm.
- Đối chiếu cuối tháng ở trang {nav.upsells}. Thấy sai loại, sai người, thiếu tour thì báo quản trị viên.`,
  },
  {
    id: "upsells",
    href: "/upsells",
    overview: "{nav.upsells}: lịch sử tour đã làm và dịch vụ bán thêm của từng người.",
    detail: `
- Mặc định hiện tháng này, đổi khoảng ngày để xem kỳ khác. Mỗi người chỉ thấy phần của mình; quản trị viên thấy tất cả.
- Dịch vụ bán thêm vào thẻ có sẵn được gắn nhãn Upsale, ghi tên người bán và {upsells.sharedSales} nếu có.
- Trạng thái dòng bán thêm: {upsells.valid}, {upsells.refunded}, {upsells.cardRefunded}, {upsells.cancelled}.`,
  },
  {
    id: "care",
    href: "/care/cards",
    overview: "{nav.care}: danh sách khách có thẻ cần hỏi thăm sau buổi làm hoặc nhắc buổi tiếp theo. Telesales và chăm sóc khách hàng làm.",
    detail: `
- Ba loại việc: {care.types.aftercare} (khách vừa làm tour), {care.types.reminder} (sắp tới tour đã chốt lịch), {care.types.journey} (đã tới lúc làm buổi tiếp theo mà chưa hẹn).
- Hạn: hỏi thăm trong 48 giờ sau giờ tour. Nhắc tour: nhắn chậm nhất 3 ngày trước tour; việc hiện ra khi tour còn 7 ngày.
- Hệ thống đọc SMAX để biết đã nhắn chưa: có tin Lavian gửi trong khoảng đó thì tính là đã nhắn và rời {care.ranges.todo}. Khách không có hội thoại SMAX thì tính là chưa nhắn.
- Cách làm: mở {care.ranges.todo}, liên hệ bằng {care.chat} hoặc {care.whatsapp}, rồi bấm {care.checkin} và ghi khách thấy thế nào (không bắt buộc). Ghi chú lưu vào hồ sơ khách.
- Bấm nhầm: {care.undo}, chỉ người ghi hoặc quản trị viên làm được.
- Khách đồng ý buổi tiếp theo thì tạo lịch hẹn, việc chuyển sang {care.ranges.booked}.
- Lọc theo nhân viên; trang nhớ lựa chọn lần trước.`,
  },
  {
    id: "referrals",
    href: "/referrals",
    overview: "{nav.referrals}: theo dõi người giới thiệu khách. Cách tính hoa hồng do quản trị viên quản lý.",
    detail: `
- Hoa hồng = 5% tiền đã thu của mọi thẻ chưa huỷ của khách được giới thiệu, cộng dồn không giới hạn thời gian, trừ số đã chi. Khách hoàn tiền sau khi đã chi thì số còn phải trả thành âm.
- Gắn người giới thiệu ở form khách. Khách đã có thẻ thì chỉ quản trị viên đổi được.
- Ghi chi: mở người giới thiệu, nhập số tiền, bấm {referrals.addPayout}. Chỉ quản trị viên xoá được lần chi.`,
  },
  {
    id: "documents",
    href: "/documents",
    overview: "{nav.documents}: quy định, quy trình, biểu mẫu, video đào tạo.",
    detail: `
- Mỗi người chỉ thấy tài liệu dành cho bộ phận mình hoặc cho mọi bộ phận. Có thích, bình luận và trả lời bình luận để hỏi.
- Hướng dẫn chi tiết kèm video theo từng bộ phận nằm ở danh mục {documents.cat_training}.
- Chỉ quản trị viên thêm, sửa, xoá tài liệu; tài liệu có thể có bản Việt, Anh, Indonesia, tệp PDF và video.`,
  },
  {
    id: "leave",
    href: "/leave",
    overview: "{nav.leave}: gửi đơn xin nghỉ và xem lịch nghỉ.",
    detail: `
- Gửi đơn: vào {nav.leave}, bấm {leave.create}, chọn loại nghỉ, ngày, buổi (chỉ khi nghỉ 1 ngày), lý do, rồi {leave.send}.
- Tự duyệt khi đủ 3 điều kiện: báo trước ít nhất 3 ngày; không trùng ngày với người cùng bộ phận đã được duyệt (Leader tính chung nhóm, nghỉ nửa ngày cũng tính); tối đa 1 ngày Thứ 6, Thứ 7 hoặc Chủ nhật mỗi tháng.
- Thiếu điều kiện thì đơn ở {leave.status_pending}, có ghi điều kiện chưa đạt. Nghỉ ốm hay việc gấp vẫn gửi được.
- Mỗi bộ phận chỉ 1 người nghỉ một ngày; quản lý cũng không duyệt người thứ hai được nếu chưa huỷ phép người trước.
- Số ngày tính cả hai đầu, gồm cả cuối tuần và ngày lễ. Xin bù được cho ngày đã qua tối đa 30 ngày. Nửa ngày tính 0,5.
- Tự huỷ được đơn còn {leave.status_pending}. Đơn đã duyệt thì nhờ người duyệt bấm {leave.revoke}.
- {nav.leaveCalendar}: mọi người thấy đơn đã duyệt và ngày lễ Indonesia. Lý do nghỉ chỉ người gửi và người duyệt đọc được.
- CRM chỉ đếm số ngày đã nghỉ, chưa trừ quỹ phép năm.`,
  },
  {
    id: "leave_approvals",
    href: "/leave/approvals",
    open: canReviewLeave,
    overview: "{nav.leaveApprovals}: quản trị viên và Trưởng nhóm Telesales duyệt đơn nghỉ chưa đủ điều kiện tự duyệt.",
    detail: `
- Tab {leave.status_pending} luôn hiện mọi đơn chờ, kể cả ngoài khoảng ngày đang lọc. Bấm {leave.approve} hoặc {leave.reject}, có thể kèm ghi chú gửi nhân viên.
- Báo người cùng bộ phận đã được duyệt nghỉ trùng ngày: {leave.revoke} người đó trước, hoặc từ chối đơn này.
- Đơn đã duyệt chỉ còn {leave.revoke}; đơn đã từ chối hoặc đã huỷ không đổi lại được. Không ai tự duyệt đơn của mình.`,
  },
  {
    id: "feedback",
    href: "/feedback",
    overview: "{nav.feedback}: gửi góp ý, báo lỗi, đề xuất cho quản lý.",
    detail: `
- Bấm {feedback.create}, chọn loại, nhập tiêu đề, nội dung, dán ảnh chụp màn hình nếu có, rồi {feedback.send}.
- Nhân viên chỉ thấy góp ý của mình; quản trị viên thấy tất cả, phản hồi và đổi trạng thái. Có phản hồi thì chuông báo.
- Chỉ xoá được góp ý còn trạng thái {feedback.status_new}.
- {assistant.title} trả lời số liệu thật (doanh thu, thẻ, lịch hẹn, khách, tour, nghỉ phép) cho quản trị viên, chỉ xem, không sửa được dữ liệu. Các vai trò khác xem số ở trang báo cáo của bộ phận mình.
- Quản trị viên hỏi {assistant.title} về quảng cáo Facebook thì hỏi gì trả lời nấy. "Nay tiêu bao nhiêu": một câu gồm chi tiêu, tin nhắn, chi phí mỗi tin. Hỏi thêm khách tiềm năng, Booking, so với kỳ trước: có thẻ số liệu và biểu đồ theo ngày. "Camp nào ổn": thẻ có thêm chiến dịch chia nhóm {assistant.ads.good}, {assistant.ads.weak}, {assistant.ads.normal}, {assistant.ads.few}. Nhóm tính theo chi tiêu / tin nhắn so với trung bình cả kỳ: rẻ hơn 15% là tốt, đắt hơn 30% là nên xem lại, có Booking với chi phí hợp lý cũng là tốt. Trên máy tính bấm {assistant.expand} để xem rộng hơn. Bật, tắt chiến dịch vẫn làm ở trang {nav.marketing}.
- Lệnh nhanh: gõ / ở ô nhập của {assistant.title} rồi chọn. /help: {assistant.commands.help}. /new: {assistant.commands.new}, {assistant.title} cũng quên các câu cũ. /feedback: {assistant.commands.feedback}. Chỉ quản trị viên có /revenue: {assistant.commands.revenue}, và /ads: {assistant.commands.ads}.
- Câu hỏi gửi {assistant.title} được lưu lại để bổ sung hướng dẫn.`,
  },
  {
    id: "ratings",
    href: "/ratings",
    overview: "{nav.ratings}: khách chấm sao Sales, Master và cơ sở qua link, cùng đánh giá trên Google Maps; quản trị viên xem kết quả.",
    detail: `
- Chỉ quản trị viên mở được {nav.ratings}. Trang chia tab theo loại: {ratings.linkTab} và Google Maps.
- Tab {ratings.linkTab}: mỗi dòng là một lượt khách gửi từ {common.reviewLink}, link chung hoặc link riêng ở {nav.bookings}.
- Lọc theo ngày gửi, Sales, Master. {ratings.count} và điểm trung bình của từng mục tính theo đúng bộ lọc đang chọn.
- Từ 2 sao trở xuống tô đỏ. Bảng hiện đủ góp ý. Bấm vào dòng để xem thêm ngôn ngữ và thiết bị của khách.
- Cột {ratings.customer} hiện tên và SĐT khi khách gửi từ link riêng ở {nav.bookings}. Lượt gửi từ link chung là ẩn danh nên cột này hiện "—". Không sửa hay xoá được trong CRM.
- Một mạng gửi tối đa 20 lượt mỗi giờ; quá thì khách thấy câu {review.tooMany}
- Tab Google Maps: mỗi đánh giá có một số sao chung, không gắn với Sales hay Master. CRM không tự lấy từ Google: bấm {ratings.import} để đưa file .xlsx vào. Nhập lại file mới thì thêm người mới, cập nhật người cũ, không bị trùng. Đánh giá đã xoá trên Google vẫn còn trong CRM.
- Nhập xong, AI tự dịch sang tiếng Việt, Anh, Indonesia; đổi ngôn ngữ CRM là nội dung đổi theo. Đang dịch dở mà đóng trang thì mở lại trang sẽ dịch tiếp. Góp ý ở tab {ratings.linkTab} không được dịch.
- {ratings.reviewedOn} ở tab Google Maps là ngày ước tính vì Google chỉ ghi kiểu "2 tháng trước", có thể lệch vài tuần. Tab này mặc định hiện mọi ngày. Bảng chỉ hiện đánh giá có nội dung; đánh giá chỉ chấm sao bị ẩn khỏi bảng nhưng vẫn tính vào các ô số, nên {ratings.count} có thể nhiều hơn số dòng; {ratings.average} và {ratings.low} tính theo bộ lọc đang chọn.`,
  },
  {
    id: "services",
    href: "/services",
    overview: "{nav.services}: bảng nhóm dịch vụ và giá niêm yết.",
    detail: `
- Xem nhóm dịch vụ, tên, giá. Khi sửa thì nhập giá Rupiah. Người chỉ có quyền xem thì không sửa được.
- Người có quyền sửa: thêm, đổi giá, bật / tắt {services.colActive}. {services.tourableLabel}: bật thì dịch vụ sinh tour và tính công Master; tắt cho mực, phí, sản phẩm.
- Dịch vụ đã dùng trong lịch, tour hoặc thẻ thì không xoá được, hãy tắt {services.colActive}. Đổi giá niêm yết không đổi thẻ đã bán.`,
  },
  {
    id: "reports",
    href: "/reports",
    overview: "{nav.reports}: số liệu kinh doanh tổng, dành cho quản trị viên.",
    detail: `
- Đầu trang, cùng hàng với ô ngày (màn hẹp thì xuống hàng dưới), có thanh {reports.goal.title}. Dưới là 3 hàng không có tiêu đề, mỗi hàng 7 ô. Hàng 1 là Telesales (xanh lá): {reports.metric.messages}, {reports.metric.bookings}, {reports.metric.newBookings}, {reports.metric.oldBookings}, {reports.metric.due}, {reports.metric.newDue}, {reports.metric.broken}. Hàng 2 là Sales (hồng): {reports.metric.revenue}, {reports.metric.paid} (có {reports.metric.debt} ở dòng dưới), {reports.metric.collected}, {reports.metric.avgOrder}, {reports.metric.arrivals}, {reports.metric.purchases}, {reports.metric.notBought}. Hàng 3 là Marketing (cam): {reports.metric.adsPct}, {reports.metric.spend}, chi phí mỗi tin nhắn, Booking, rồi {reports.metric.costPerVisit}, {reports.metric.costPerArrival}, {reports.metric.arrivalRate}. 3 ô cuối của cả 3 hàng cùng màu tím. Dưới 3 hàng là {reports.experience.title}. Ô số tiền hiện đủ số, số dài thì chữ tự nhỏ lại. Từ 31/12/2026 mỗi ô chỉ còn tên, số, phần trăm chữ nhỏ cạnh số (ví dụ "6 - 3%") và mũi tên tăng giảm dưới số: tạm ẩn số nhỏ bên dưới, thanh tiến độ và mức đạt KPI. Ô {reports.metric.noShows} đã bỏ, thay bằng {reports.metric.newDue}.
- Phần trăm cạnh số: {reports.metric.bookings} chia {reports.metric.messages}; {reports.metric.newBookings} và {reports.metric.oldBookings} chia {reports.metric.bookings}; {reports.metric.newDue}, {reports.metric.broken} và {reports.metric.arrivals} chia {reports.metric.due}; {reports.metric.purchases} và {reports.metric.notBought} chia {reports.metric.arrivals}. Các ô khác không có phần trăm. Rê chuột vào phần trăm để xem chia cho gì.
- Mũi tên và phần trăm dưới số: tăng, giảm so với kỳ liền trước cùng số ngày (xem hôm nay thì so với hôm qua); rê chuột để xem số kỳ trước. Xanh lá là tốt lên, đỏ là xấu đi; {reports.metric.spend} không tô màu. Không hiện ở ô {reports.metric.debt}, và khi kỳ trước bằng 0 hoặc thiếu dữ liệu.
- Đặt hoặc sửa KPI: chỉ quản trị viên, bấm biểu tượng bánh răng ({reports.kpi.title}) ở cuối bên phải thanh {reports.goal.title}, chọn tháng, nhập số rồi lưu. Đặt được KPI cho tin nhắn, Booking, lịch hẹn, doanh số, thực thu, trung bình đơn, khách đến, khách mua, tỉ lệ chốt, chi phí Ads và chi phí trên mỗi bước. Ô để trống là không đặt. Tháng chưa đặt thì tự lấy KPI của tháng gần nhất trước đó; sửa tháng nào thì tháng đó và các tháng sau chưa đặt riêng đổi theo. KPI tiền nhập bằng Rupiah.
- Cách so KPI (mức đạt ở từng ô đang tạm ẩn, chỉ còn {reports.goal.title}): chỉ số cộng dồn (nhãn trong form có chữ tháng) đặt cho cả tháng, xem kỳ ngắn hơn thì chia theo số ngày. Ví dụ KPI 3.000 tin nhắn cho tháng 30 ngày, xem 7 ngày thì mục tiêu là 700. Tỉ lệ, trung bình và chi phí mỗi bước so thẳng. Chi tiêu, chi phí mỗi bước và {reports.metric.adsPct} thấp hơn hoặc bằng KPI là đạt.
- {reports.goal.title}: theo tháng của ngày cuối kỳ đang lọc, luôn tính {reports.metric.revenue} từ ngày 1 tới hôm nay (tháng đã qua thì tới hết tháng), không theo ngày đầu kỳ. Số tiền dưới tên thanh là KPI doanh số của tháng (trước 02/01/2027 gọi là KPI doanh thu, số không đổi), phần trăm cuối thanh là mức đã đạt, dòng chữ phía trên bên phải ghi phần thời gian của tháng đã qua. Phần trăm cạnh {reports.goal.forecast} là cao hơn (+) hay thấp hơn (-) KPI. {reports.goal.perDay} = phần còn thiếu chia số ngày còn lại, không tính hôm nay. {reports.goal.forecast} = doanh số chia số ngày đã qua, nhân số ngày của tháng. Tháng chưa có KPI doanh số thì thanh trống, các số cần KPI hiện "—"; quản trị viên bấm bánh răng cuối thanh để nhập.
- {reports.metric.arrivalRate} = {reports.metric.arrivals} chia {reports.metric.messages}, tính tất cả khách đến, kể cả khách nhắn tin từ trước kỳ; xem một ngày thì chỉ để tham khảo. {reports.metric.showRate} = {reports.metric.arrivals} chia {reports.metric.due}. {reports.metric.closeRate} = {reports.metric.purchases} chia {reports.metric.arrivals}, không bao giờ quá 100%.
- {reports.metric.debt}: phần khách còn nợ tới nay của các thẻ bán trong kỳ, bằng {reports.metric.revenue} trừ {reports.metric.paid}, không gồm nợ của thẻ bán trước đó. CRM chưa ghi hạn trả nên không có nợ quá hạn.
- {reports.experience.title}: đánh giá trong kỳ từ link đánh giá và Google Maps (ngày của Google Maps là ngày ước tính). Từ 4 sao là {reports.experience.good}, từ 2 sao trở xuống là {reports.experience.bad}, còn lại là {reports.experience.neutral}; lượt từ link lấy trung bình 3 mục. {reports.experience.refunds}: số thẻ hoàn tiền trong kỳ. {reports.experience.complaints}, {reports.experience.unhandled}, {reports.experience.complaintRate} đang hiện "—" vì CRM chưa có chỗ ghi khiếu nại.
- {reports.metric.data} (trước đây tên là Data; xem ở {reports.funnel} và biểu đồ {reports.trend}): mọi khách tạo trong kỳ, có SĐT hay chưa, đang ở trạng thái nào cũng tính. Không phải chỉ khách có trạng thái Tiềm năng. {reports.metric.bookings}: lịch có ngày tạo trong kỳ. {reports.metric.deposits} (trước đây là ô Đặt cọc, đếm khách): trong số Booking đó, lịch của khách có tiền cọc.
- {reports.metric.due}: mọi lịch có ngày hẹn trong kỳ, kể cả Booking tạo từ kỳ trước. Bằng {reports.metric.arrivals} cộng {reports.metric.broken} cộng lịch khách không đến cộng lịch chưa tới giờ hẹn. {reports.metric.newDue}: trong số đó, lịch của Booking cũng được tạo trong kỳ; xem hôm nay thì là Booking tạo hôm nay và hẹn đến ngay hôm nay. Cột {performance.scheduled} ở bảng nhân viên Telesales đếm cùng cách, nhưng chỉ gồm lịch của nhân viên trong bảng. {reports.metric.newBookings}: Booking của khách cũng được tạo trong kỳ; {reports.metric.oldBookings}: của khách có từ trước kỳ, nên xem kỳ càng ngắn thì {reports.metric.oldBookings} càng nhiều.
- {reports.metric.arrivals}: lịch có ngày hẹn trong kỳ và khách đã đến, kể cả Booking tạo từ kỳ trước.
- {reports.metric.broken}: lịch có ngày hẹn trong kỳ, trạng thái {appointments.visitStatus.cancelled} hoặc {appointments.visitStatus.rescheduled}, cộng chung một số. Khách đến rồi mà chưa ai đổi trạng thái thì vẫn là {appointments.visitStatus.waiting}, không vào {reports.metric.arrivals}, nên cần cập nhật trạng thái ở trang {nav.appointments}.
- {reports.metric.purchases}: trong số {reports.metric.arrivals}, lịch đã bán thẻ (thẻ chưa huỷ, chưa hoàn hết tiền). {reports.metric.notBought} = {reports.metric.arrivals} trừ {reports.metric.purchases}, gồm cả khách vừa đến mà Sales chưa tạo thẻ. Trước 30/12/2026 ô này đếm thẻ tạo trong kỳ nên có lúc lớn hơn số khách đến.
- {reports.metric.revenue}: giá trị các thẻ bán trong kỳ, đã trừ voucher, kể cả phần khách còn nợ. {reports.metric.paid}: tiền đã thu tới nay của chính các thẻ đó. {reports.metric.collected}: mọi tiền nhận trong kỳ theo ngày nhận, gồm tiền cọc (kể cả khách chưa mua thẻ), tiền thu ở thẻ và tiền trả nợ thẻ mua từ trước, hoàn tiền trừ ngược; cọc tính một lần vào ngày nhận; vì vậy có thể cao hơn {reports.metric.revenue}. Từ 02/01/2027 số trước đây tên Doanh thu đổi tên thành {reports.metric.revenue}.
- {reports.metric.avgOrder} (trung bình đơn) = {reports.metric.revenue} chia số thẻ bán trong kỳ.
- Đếm theo sự kiện trong kỳ nên kỳ ngắn có thể hơn 100%: khách đến, hủy, không đến tính theo ngày hẹn, còn Booking tính theo ngày tạo.
- Mọi phần trăm trên màn hình là số nguyên, làm tròn lên: 12,1% hiện 13%. Vì vậy các phần của biểu đồ tròn cộng lại có thể hơn 100%.
- {reports.metric.adsPct} = {reports.metric.spend} chia {reports.metric.revenue}, càng thấp càng tốt; chưa có {reports.metric.revenue} thì hiện gạch ngang.
- {reports.metric.costPerMessage}, {reports.metric.costPerBooking}, {reports.metric.costPerVisit}, {reports.metric.costPerArrival}: lấy toàn bộ {reports.metric.spend} trong kỳ chia số tương ứng, gồm cả khách không đến từ quảng cáo.
- {reports.funnel}: tỉ lệ mọi bước đều chia {reports.metric.messages}, không chia bước liền trước. Ví dụ 1.404 tin nhắn, 175 Booking là 13%.
- Biểu đồ tròn có ô chọn: {reports.breakdown.sources}, {reports.breakdown.sales}, {reports.breakdown.tours}, {reports.breakdown.customers}. {reports.breakdown.sources} và {reports.breakdown.customers} đếm lịch tạo trong kỳ; {reports.breakdown.fresh} là khách cũng được tạo trong kỳ, {reports.breakdown.returning} là khách có từ trước kỳ. {reports.breakdown.sales}: cọc tính cho Sales của thẻ đã trừ cọc, cọc chưa trừ vào thẻ nào thì vào {salesReport.unassigned}; có người bị âm do hoàn tiền thì hiện danh sách số tiền thay cho biểu đồ.
- Biểu đồ {reports.trend} có tab kỳ riêng ({common.datePreset.today}, {common.datePreset.yesterday}, {common.datePreset.thisWeek}, {common.datePreset.lastWeek}, {common.datePreset.last7}, {common.datePreset.thisMonth}, {common.datePreset.lastMonth}): bấm tab chỉ đổi biểu đồ, các ô số và phễu vẫn theo ô ngày đầu trang. Mở trang thì ô ngày đầu trang là {common.datePreset.today}, còn biểu đồ hiện {common.datePreset.last7}. Chưa bấm tab thì biểu đồ theo ô ngày đầu trang; trang đang lọc 1 ngày thì biểu đồ hiện 7 ngày kết thúc ở ngày đó. Đổi ô ngày đầu trang thì tab đã bấm bị bỏ. Trên máy tính, biểu đồ dài hơn 14 ngày thì {reports.funnel} và biểu đồ tròn tự thu nhỏ để biểu đồ {reports.trend} rộng hơn.
- Biểu đồ {reports.trend} luôn so sánh 3 chỉ số {reports.metric.data}, {reports.metric.bookings} và {reports.metric.arrivals}, không chọn chỉ số khác được; chỉ số khác theo ngày thì xem bảng {reports.daily}. {reports.metric.scheduled} trong bảng {reports.daily} là một phần của {reports.metric.bookings}: Booking tạo ngày đó và có ngày hẹn nằm trong kỳ đang xem, xếp vào ngày tạo Booking, nên không bao giờ lớn hơn {reports.metric.bookings}. Khác ô số {reports.metric.due} đầu trang: ô đó đếm mọi lịch theo ngày hẹn, kể cả Booking tạo từ kỳ trước. Những ngày cuối kỳ thường thấp hơn vì khách hẹn sang sau kỳ chưa được tính. Biểu đồ hiện tối đa 7 ngày một lần, mở ra ở ngày đầu kỳ (bên trái); kỳ dài hơn thì cuộn sang phải để xem các ngày sau. Số in sẵn trên cột khi đủ chỗ, nhiều cột thì xoay dọc; màn hình hẹp mà quá nhiều cột thì không in, rê chuột hoặc chạm vào cột để xem số.
- Bảng {reports.daily} nằm cuối trang, có kỳ riêng: {reports.period.month}, {reports.period.quarter} hoặc {reports.period.custom} (tối đa 366 ngày), mở ra ở tháng này. Đổi kỳ của bảng không đổi các ô số, và ô ngày đầu trang không đổi bảng. Kỳ chưa hết thì tính tới hôm nay. Cột chia 3 nhóm: Marketing ({reports.metric.spend}, {reports.metric.messages}, {reports.metric.costPerMessage}, {reports.metric.adsPct}), Telesales ({reports.metric.bookings}, {reports.metric.newBookings}, {reports.metric.oldBookings}, {reports.metric.scheduled}, {reports.metric.arrivals}), Sales ({reports.metric.purchases}, {reports.metric.revenue}, {reports.metric.paid}, {reports.metric.collected}, {reports.metric.avgOrder}); cột cuối cùng {reports.metric.arrivalRate} đứng riêng, chữ tím. {reports.metric.newBookings} trong bảng là Booking của khách được tạo trong kỳ của bảng, nên có thể khác ô số khi hai kỳ khác nhau. Dòng tổng luôn hiện ở cuối bảng, tính cả kỳ. Số tiền không ghi ký hiệu, theo loại tiền chọn ở thanh trên cùng. Trên điện thoại hiện sẵn 7 ngày gần nhất, bấm "Xem thêm" để mở các ngày còn lại. Bảng không còn cột {reports.metric.data} và {reports.metric.deposits}. Trang không có ô Chi tiêu / Tiềm năng; cần thì lấy {reports.metric.spend} chia {reports.metric.data}.
- Cuối trang có bảng từng nhân viên của Telesales, Sales và Master trong cùng khoảng ngày. Cách tính giống trang {nav.telesales}, {nav.salesReport}, {nav.masterReport}. Cả ba bảng có hạng cạnh tên, hạng 1, 2, 3 là huy hiệu: Telesales xếp theo {telesales.card.bookings}, Sales theo {salesReport.value}, Master theo {masterReport.tours}; bằng nhau thì cùng hạng, chưa có số thì không xếp hạng.
- Mọi số tiền ở trang này dùng một loại tiền chọn ở thanh trên cùng, mặc định Rupiah. Quy đổi theo tỷ giá đang hiện ở đó.
- Trang không hiện ROAS. Cần ROAS thì lấy {reports.metric.revenue} chia {reports.metric.spend}; hai số đã cùng loại tiền. {reports.metric.revenue} gồm mọi khách trong kỳ, không chỉ khách từ quảng cáo.
- Bảng Sales có cột hoa hồng 0,5% tiền thu ở thẻ, giống trang {nav.salesReport}. Bảng Master ở trang này không có {masterReport.commission}: xem ở trang {nav.masterReport}. Thẻ tính cho Sales trên lịch hẹn; không có thì tính cho người tạo thẻ.
- Chi tiêu và tin nhắn lấy từ Facebook Ads. Ô hiện gạch ngang là nguồn đó đang lỗi, thường do token hết hạn.`,
  },
  {
    id: "finance",
    href: "/finance",
    overview: "{nav.finance}: tiền vào, chi phí, công nợ trong kỳ, dành cho quản trị viên.",
    detail: `
- Không có chỗ nhập số liệu: mọi số tự tính từ thẻ liệu trình, tiền cọc, tour và Facebook Ads. Mở ra là 7 ngày gần nhất, đổi kỳ ở ô ngày (tối đa 366 ngày).
- 8 ô số: {salesReport.collected}, {finance.ads}, {finance.pay}, {finance.rest}, {salesReport.value}, {salesReport.paid} (có {salesReport.due} của các thẻ đó ở dòng dưới), {finance.dueNow}, {finance.heldDeposit}. Mũi tên là so với kỳ liền trước cùng số ngày.
- {salesReport.value}, {salesReport.paid}, {salesReport.collected} tính giống trang {nav.reports} và {nav.salesReport}.
- {finance.pay} = công Master + hoa hồng Sales (0,5% tiền thu ở thẻ) + hoa hồng người giới thiệu (5% tiền thu ở thẻ của khách được giới thiệu). Đây là số phát sinh trong kỳ, không phải số đã trả. Công Master gồm cả tour chưa xác nhận, khớp trang {nav.masterReport}.
- {finance.cost.telesales} không nằm trong tổng vì bậc hoa hồng tính theo tỉ lệ của cả tháng; bấm "{finance.monthly}" để sang trang {nav.performance}.
- {finance.rest} = {salesReport.collected} trừ {finance.ads} trừ {finance.pay}. Không phải lợi nhuận: CRM không có lương, mặt bằng, vật tư, phí cà thẻ, hoa hồng Telesales.
- {finance.dueNow}: số khách còn nợ tới nay của mọi thẻ. {finance.heldDeposit}: tiền cọc đã nhận mà chưa trừ vào thẻ nào. Hai số này không đổi theo ô ngày.
- Bảng {finance.byMethod}: {finance.method.card}, {finance.method.bank}, {finance.method.cash} theo phương thức Sales chọn khi thu tiền; {finance.method.deposit} là dòng riêng vì CRM không ghi khách cọc bằng cách nào. {finance.refunded} trừ ở phương thức đã hoàn, vào ngày hoàn. Dòng tổng bằng ô {salesReport.collected}.
- Trang không có tồn quỹ, số dư ngân hàng, đối chiếu sao kê, kiểm két: CRM không có các số đó.
- Ô {finance.ads} và {finance.rest} hiện gạch ngang là Facebook đang lỗi, thường do token hết hạn.`,
  },
  {
    id: "sales_report",
    href: "/cards/report",
    overview: "{nav.salesReport}: kết quả bán hàng theo từng Sales, dành cho Sales, Sales Leader và quản trị viên. Trong menu nằm dưới {nav.appointments}.",
    detail: `
- Sales chỉ thấy số của mình; Sales Leader và quản trị viên thấy cả team.
- {salesReport.value} và {salesReport.cards}: thẻ chưa huỷ tạo trong kỳ. {salesReport.paid}: tiền đã thu tới nay của chính các thẻ đó, {salesReport.due} ở dòng dưới là phần còn nợ của chúng. {salesReport.collected}: mọi tiền nhận trong kỳ theo ngày nhận, gồm tiền cọc và tiền trả nợ thẻ kỳ trước, trừ tiền hoàn. Cọc chưa trừ vào thẻ nào chỉ có trong số chung, không tính cho Sales nào. {salesReport.upsale} nằm trong ô {salesReport.value}, tính theo ngày bán thêm, kể cả trên thẻ kỳ trước. Từ 02/01/2027 {salesReport.value} là số trước đây tên Doanh thu.
- Bảng {salesReport.bySeller}: chọn được một người ở ô {salesReport.allSellers}. Phần trăm dưới {salesReport.bought} là chia {salesReport.arrived}; dưới {salesReport.paid} là chia {salesReport.value}. Dưới {salesReport.perBuyer}, {salesReport.upsale}, {salesReport.voucher} là số thẻ. {salesReport.dueNow} là số còn nợ lúc này của mọi thẻ nên không bằng {salesReport.value} trừ {salesReport.paid}. {salesReport.revenueShare}: phần của từng Sales trong {salesReport.value} các Sales cộng lại. Bảng không còn cột {salesReport.noPurchase} và {salesReport.closeRate}, xem ở các ô số đầu trang.
- Ô {salesReport.closeRate} = {salesReport.cards} chia khách có hẹn. Khách có hẹn = {salesReport.arrived} cộng khách {salesReport.noPurchase} mà lịch còn {appointments.visitStatus.waiting}. Trước 26/12/2026 chỉ chia cho {salesReport.arrived} nên tỉ lệ cao hơn. Khách, thẻ chưa gán Sales không hiện thành dòng riêng trong bảng {salesReport.bySeller} nhưng vẫn nằm trong dòng {salesReport.total}, nên {salesReport.total} có thể cao hơn các dòng cộng lại.
- {salesReport.perBuyer} (trước đây tên là Trung bình đơn, TB / khách mua) = {salesReport.value} chia số khách mua trong kỳ. Trang {nav.reports} lấy {reports.metric.revenue} chia số thẻ, nên hai số có thể lệch. Một khách mua nhiều thẻ chỉ đếm một lần, nên số này có thể cao hơn trung bình mỗi thẻ ở ô {salesReport.cards}.
- {salesReport.noPurchase}: lịch {appointments.visitStatus.no_purchase}, cộng khách có hẹn trong kỳ mà tới nay chưa có thẻ, kể cả lịch còn {appointments.visitStatus.waiting}. Không tính khách có tiền cọc, lịch hôm nay và hôm qua, lịch đã huỷ hoặc đổi, khách đã mua thẻ trước đó. Mỗi khách tính một lần, ở lịch gần nhất; khách mua thẻ sau thì tự ra khỏi số này. Bảng {salesReport.reasons} đếm theo từng lý do, chưa ghi lý do thì vào dòng {salesReport.reasonNone}; Sales chỉ thấy khách của mình.
- Hoa hồng Sales là 0,5% tiền thu ở thẻ: cọc tính vào ngày bán thẻ, cộng các khoản thu theo ngày thu, trừ tiền hoàn. Cách tính này không đổi khi {salesReport.collected} tính thêm cọc theo ngày nhận, nên hoa hồng có thể không bằng 0,5% của {salesReport.collected}. Thẻ tính cho Sales trên lịch hẹn; không có thì tính cho người tạo thẻ.
- {salesReport.voucher}: tiền voucher đã giảm trên thẻ tạo trong kỳ của Sales đó, dưới là số thẻ.
- {salesReport.dueNow}: số tiền khách còn nợ lúc này, không theo khoảng ngày.`,
  },
  {
    id: "master_report",
    href: "/tour/report",
    overview: "{nav.masterReport}: số tour, hoá đơn, hoa hồng, bán thêm và đánh giá của khách theo từng Master, dành cho Master Leader và quản trị viên. Trong menu nằm dưới {nav.tour}.",
    detail: `
- {masterReport.tours}: tour có Master nhận, ngày tour trong kỳ và không quá hôm nay, gồm cả tour chưa xác nhận.
- {masterReport.bill}: giá trọn gói, chỉ ghi ở tour đầu tiên của mỗi dịch vụ. {masterReport.commission}: tính từng tour, cùng cách với trang {nav.tour}.
- {masterReport.upsale}: dịch vụ do chính Master thêm vào thẻ, không gồm dịch vụ Sales bán thêm.
- Bảng {masterReport.byMaster} có số tour theo loại, hoá đơn, bán thêm, hoa hồng và đánh giá của khách. Dưới {masterReport.bill} là số tour có ghi hoá đơn. Bấm tên cột để sắp xếp, chọn một Master ở ô góc phải bảng.
- Đánh giá của khách trong bảng (4 cột cuối): lấy sao mục {ratings.master} ở {nav.ratings}, tab {ratings.linkTab}, theo ngày khách gửi. {masterReport.rating.good} là 4 đến 5 sao, {masterReport.rating.neutral} là 3 sao, {masterReport.rating.bad} là 1 đến 2 sao; tỉ lệ chia {masterReport.rating.total}. Khách đánh giá cùng một Master nhiều lần thì tính 1 khách, lấy lần mới nhất trong kỳ; gửi qua link chung thì mỗi lượt là 1 khách, nên số này có thể khác {ratings.count}. Không gồm Google Maps vì ở đó không ghi Master.
- Quản trị viên bấm vào số khách ở các cột đánh giá (cả dòng {masterReport.total}) để xem từng đánh giá: tên, SĐT khách, số sao, góp ý, lúc gửi. Gửi qua link chung thì hiện {masterReport.rating.anonymous}. Bảng Master ở trang {nav.reports} cũng bấm được.
- Master Leader chỉ thấy số khách và tỉ lệ, không bấm xem từng đánh giá được.
- {masterReport.unconfirmed} chỉ còn ở ô số đầu trang, tính cho mọi Master.
- Tour đã qua ngày mà chưa Master nào nhận thì không được tính vào báo cáo: quản trị viên gán Master ở trang {nav.tour}.`,
  },
  {
    id: "telesales_performance",
    href: "/customers/performance",
    overview: "{nav.performance}: kết quả làm việc của từng Telesales, có 2 tab {performance.tabs.overview} và {performance.tabs.kpi}. Trong menu nằm dưới {nav.customers}.",
    detail: `
- Tab {performance.tabs.kpi} xem theo tháng: 5 ô {performance.kpi.metric.messages}, {performance.kpi.metric.bookings}, {performance.kpi.metric.scheduled}, {performance.kpi.metric.arrived}, {performance.kpi.metric.arrivedRate} so với mục tiêu, còn thiếu hay vượt bao nhiêu. Telesales chỉ thấy số và mục tiêu của mình. Trưởng nhóm Telesales và quản trị viên chọn được từng người và thấy thêm {performance.kpi.ranking}.
- Chỉ quản trị viên đặt được KPI: nút {performance.kpi.set} ở tab {performance.tabs.kpi}, chọn {performance.kpi.wholeTeam} hoặc một người, nhập số rồi bấm {performance.kpi.save}. Mục tiêu cả đội và từng người lưu riêng, không tự chia hay cộng. Tháng chưa đặt thì lấy mục tiêu của tháng gần nhất trước đó; xoá trống là thôi đặt từ tháng đó. KPI này khác KPI ở trang {nav.reports}.
- {performance.kpi.metric.messages} ở tab {performance.tabs.kpi}: xem {performance.team} là tin nhắn từ quảng cáo Facebook, xem từng người, bảng {performance.kpi.ranking} và hoa hồng là khách mới trên SMAX, vì Facebook không cho biết tin nhắn thuộc nhân viên nào. Vì vậy cộng từng người có thể khác số cả đội. {performance.kpi.metric.arrivedRate} chia theo đúng nguồn đó. Ô cả đội hiện gạch ngang kèm cảnh báo là đang lỗi kết nối Facebook, thường do token hết hạn, báo quản trị viên.
- {performance.kpi.score}: trung bình phần trăm đạt của các chỉ số có mục tiêu, mỗi chỉ số tính tối đa 100%. Hiện gạch ngang khi người đó chưa được đặt KPI hoặc chưa có số tin nhắn.
- {performance.income.title}: số tạm tính của tháng đang xem, Telesales thấy số của mình, {performance.team} là cộng từng người. Hoa hồng lấy một mức theo tỉ lệ {performance.kpi.metric.arrivedRate} của từng người (chưa làm tròn) nhân mọi khách đến của người đó: dưới 5% là 0; 5% đến 8% là 20.000; trên 8% đến dưới 10% là 30.000; 10% đến dưới 12% là 40.000; 12% đến 15% là 60.000; trên 15% là 100.000 Rupiah mỗi khách. {performance.income.bonus}: 50.000 Rupiah cho mỗi khách đặt và đến trong cùng ngày. Bấm {performance.income.how} để xem bảng mức và số của từng người. Hiện gạch ngang là chưa có số tin nhắn SMAX của người đó.
- {performance.todo.title}: {performance.todo.late} là lịch hẹn trong tháng đã quá giờ mà khách chưa đến; {performance.todo.confirm} là mọi lịch sắp tới chưa xác nhận, kể cả tháng sau; {performance.todo.followUp} là khách ở trang {nav.potential} có hạn liên hệ trong tháng đã quá hạn; {performance.todo.reply} là khách mới trong tháng chưa được trả lời lần nào trên SMAX. Bấm 3 việc đầu để mở danh sách khách; trả lời tin nhắn thì làm trên SMAX.
- Ở tab {performance.tabs.kpi}, {performance.kpi.metric.scheduled} và {performance.kpi.metric.arrived} đếm mọi lịch có ngày hẹn trong tháng, kể cả Booking từ tháng trước, giống tab {performance.tabs.overview}. Các dòng dưới đây nói về tab {performance.tabs.overview}.
- Telesales chỉ thấy số của mình. Trưởng nhóm Telesales và quản trị viên chọn được từng người ở ô chọn nhân viên, bỏ trống là {performance.team}. Mở từ menu thì hiện {common.datePreset.last7} gần nhất (tính cả hôm nay), đổi ở ô ngày đầu trang. Bấm tên nhân viên ở bảng {telesales.staffTitle} cũng mở trang này, đúng khoảng ngày đang xem.
- Ô {performance.messages}: khách mới trên SMAX mang tag tên nhân viên, mỗi khách tính một lần, tải sau vài giây, xem tối đa 92 ngày. Hiện gạch ngang thì rê chuột để xem lý do. Báo {telesales.smaxUnavailable} là do SMAX đang nghẽn: cứ để trang mở, CRM tự thử lại thêm 3 lần, có số thì thông báo tự mất. {performance.potential}: trong số đó, khách có tag {smaxReport.status.potential} hoặc đã Booking, phần trăm là chia {performance.messages}. Vì gồm cả khách đã Booking nên cao hơn cột {smaxReport.status.potential} ở bảng {performance.channels}.
- {telesales.card.bookings}: lịch tạo trong kỳ, gồm cả khách cũ, phần trăm là chia {performance.messages}. {performance.deposits}: trong số đó, khách có tiền cọc, phần trăm là chia {telesales.card.bookings}.
- {performance.scheduled}: mọi lịch có ngày hẹn trong kỳ, kể cả Booking tạo từ kỳ trước, nên có thể lớn hơn {telesales.card.bookings}. {performance.scheduledSameDay}: trong số đó, lịch được tạo đúng ngày hẹn. {performance.outcome.arrived}: mọi khách đã đến trong các lịch hẹn đó. {performance.arrivedSameDay}: trong số đó, khách đặt và đến cùng ngày. Mỗi lịch thuộc đúng một kết quả: {performance.outcome.arrived}, {performance.outcome.rescheduled}, {performance.outcome.cancelled}, {performance.notArrived} (gồm lịch chưa tới giờ và lịch quá giờ hẹn mà khách chưa đến). Khách đã đến thì tính là đã xác nhận.
- {performance.visitReport}: các lịch hẹn đó chia theo kênh của khách (WhatsApp, Instagram). Phần trăm huỷ, đổi, đến chia {performance.scheduled}; phần trăm mua chia {performance.outcome.arrived}.
- Trưởng nhóm Telesales và quản trị viên thấy thêm bảng {telesales.staffTitle} ngay trên bảng {performance.daily}: luôn là cả đội dù đang chọn một người, theo khoảng ngày của trang, cách tính giống bảng ở trang {nav.telesales}. Bấm tên để xem số của người đó. Telesales không thấy bảng này.
- Bảng {performance.daily} ở cuối trang có kỳ riêng: {reports.period.month}, {reports.period.quarter} hoặc {reports.period.custom}, mở ra ở tháng này. Đổi kỳ của bảng không đổi các ô số, và ô ngày đầu trang không đổi bảng; đổi nhân viên thì bảng đổi theo. Kỳ dài hơn 92 ngày thì không có số tin nhắn. Bảng có 3 nhóm cột {performance.messages}, {performance.group.booking}, {performance.group.results} và cột {telesales.col.arrivedData}, dòng {telesales.total} tính cả kỳ. {telesales.col.data} xếp vào ngày khách nhắn lần đầu; {telesales.col.followUp} là khách cũ, mỗi khách chỉ tính một ngày: ngày có tin nhắn mới nhất trong kỳ, nếu sau kỳ khách còn nhắn thì lấy ngày gắn tag Booking hoặc đã đến. Booking xếp vào ngày tạo, {telesales.card.newBookings} là khách cũng được tạo trong kỳ; {performance.scheduled} và kết quả xếp vào ngày hẹn, nên trong một ngày {performance.scheduled} có thể lớn hơn {telesales.card.bookings}. {telesales.col.arrivedData} = {performance.outcome.arrived} chia {telesales.col.data}. Số 0 hiện "-"; nút {performance.exportCsv} tải bảng về máy.
- {performance.bought}: khách đến trong kỳ mà lịch đó có thẻ chưa huỷ, chưa hoàn hết tiền; phần trăm là chia {performance.outcome.arrived}. Trang này không hiện doanh thu, chỉ có hoa hồng tạm tính ở tab {performance.tabs.kpi}.
- {performance.productivity}: {performance.reply} là từ lúc khách mới nhắn tới câu trả lời đầu tiên trên SMAX, lấy trung vị (một nửa số khách được trả lời nhanh hơn mức này) để khách nhắn ban đêm không làm lệch số. {performance.followUpLate}: khách ở trang {nav.potential} có hạn liên hệ nằm trong kỳ, đã qua hạn mà chưa xử lý. {performance.fakeBookings}: Booking tạo trong kỳ mà AI thấy khách chưa chốt ngày nào hoặc Trưởng nhóm kết luận là ảo, phần trăm chia số lịch đã kiểm tra; kết quả của AI chỉ là gợi ý.
- {performance.channels}: khách mới theo trạng thái tag trên SMAX, giống bảng {smaxReport.byChannel} ở trang {nav.smaxReport}.
- Xem {performance.team} thì gồm cả lịch và khách chưa gán Telesales, nên có thể cao hơn các người cộng lại.`,
  },
  {
    id: "telesales_report",
    href: "/reports/telesales",
    overview: "{nav.telesales}: hiệu suất nhóm Telesales, dành cho Trưởng nhóm Telesales và quản trị viên. Trong menu nằm dưới {nav.customers}.",
    detail: `
- Booking là lượt đặt lịch. {telesales.card.bookings}: lịch tạo trong kỳ. {telesales.card.newBookings}: lịch của khách cũng được tạo trong kỳ. {telesales.col.oldBookings}: phần còn lại, khách đã có từ trước kỳ. {telesales.card.arrived}: lịch có ngày hẹn trong kỳ và khách đã đến. {telesales.card.arrivedSameDay}: trong số đó, lịch được tạo đúng ngày hẹn (đặt và đến cùng ngày).
- {telesales.card.confirmed} gồm cả lịch khách đã đến mà Telesales chưa bấm xác nhận.
- {telesales.col.data} (trước đây tên là Data): đếm theo khách chứ không đếm từng tin, khách mới trong kỳ mang tag tên nhân viên trên SMAX, là cột {smaxConversion.newCustomers} ở trang {nav.smaxReport}. Khách chưa gắn tag tên thì không tính cho ai; gắn tag hai người thì tính cho cả hai. Khác với {reports.metric.data} ở trang {nav.reports} là số khách tạo trong CRM, nên {telesales.col.data} thường lớn hơn nhiều. 3 cột tin nhắn tải sau vài giây, xem tối đa 92 ngày.
- {telesales.col.followUp} (trước đây tên là KH Follow-up): khách đã có trên SMAX từ trước kỳ, mang tag tên nhân viên, trong kỳ có tin nhắn (của khách hoặc của Lavian) hoặc được gắn tag Booking, đã đến. Là cột {smaxConversion.oldCustomers} ở trang {nav.smaxReport}. Tính theo tin nhắn mới nhất, nên xem lại kỳ đã qua thì số này thấp dần: khách đã nhắn tiếp sau kỳ thì không còn nằm trong kỳ đó. {telesales.col.allMessages} là tổng hai cột đó.
- Phần trăm dưới số ở bảng nhân viên: {telesales.col.data}, {telesales.col.followUp} chia {telesales.col.allMessages}; {telesales.card.newBookings} và {telesales.card.arrivedSameDay} chia {telesales.col.data} (ví dụ 100 khách, 12 Booking mới là 12%); {telesales.col.oldBookings} chia {telesales.col.followUp} (ví dụ 50 khách cũ, 5 Booking cũ là 10%); {telesales.card.bookings} chia {telesales.col.allMessages}.
- {performance.scheduled}: mọi lịch có ngày hẹn trong kỳ, kể cả Booking tạo từ kỳ trước, nên có thể lớn hơn {telesales.card.bookings}. Mỗi lịch trong {performance.scheduled} thuộc đúng một cột: {performance.outcome.arrived}, {performance.outcome.cancelled}, {performance.outcome.rescheduled}, {performance.notArrived} (gồm cả lịch chưa tới giờ); phần trăm chia {performance.scheduled}. {performance.bought}: khách đến mà lịch có thẻ chưa huỷ, chưa hoàn hết tiền, phần trăm chia {performance.outcome.arrived}. Thẻ {telesales.card.arrived} có thể cao hơn dòng {telesales.total} vì thẻ gồm cả lịch chưa gán hoặc của người ngoài nhóm Telesales. Trang {nav.performance} tính giống bảng này.
- Cột cuối {telesales.col.arrivedData}: {performance.outcome.arrived} chia {telesales.col.data}, ví dụ 200 khách mới, 30 khách đến là 15%. Khách đến ở đây gồm cả người đã nhắn hoặc đặt lịch từ kỳ trước, nên kỳ ngắn có thể vượt 100%. Dòng {telesales.total} chỉ lấy khách đến của nhân viên có tag SMAX.
- Bảng nhân viên không còn cột voucher và khách đến / Booking. Tiền voucher xem ở cột {salesReport.voucher} trang {nav.salesReport}.
- Bảng nhân viên không gồm lịch chưa gán hoặc của người ngoài nhóm Telesales, nên dòng {telesales.total} có thể thấp hơn thẻ {telesales.card.bookings}.
- Bảng nhân viên ẩn người không có số liệu nào trong kỳ (không khách SMAX, không Booking, không lịch hẹn) và người có số quá nhỏ: cả ba số đều dưới 5% của người cao nhất, ví dụ 1 khách trong khi người cao nhất có 393. Dòng {telesales.total} vẫn tính cả người bị ẩn. Không thấy tên một nhân viên: đổi sang kỳ người đó có nhiều số liệu hơn.
- Ô hiện "-" ở bảng nhân viên là số 0. Riêng 3 cột tin nhắn và cột {telesales.col.arrivedData} còn hiện "-" khi không có số, rê chuột vào thì thấy lý do; thường là tên tài khoản CRM không trùng tag nhân viên nào mà CRM đang nhận từ SMAX. Nhân viên mới thì nhờ người phụ trách CRM thêm tag.`,
  },
  {
    id: "marketing",
    href: "/marketing",
    overview: "{nav.marketing}: theo dõi quảng cáo, dành cho quản trị viên.",
    detail: `
- Chi tiêu, tin nhắn, khách tiềm năng, Booking, đến cơ sở theo chiến dịch và theo số WhatsApp, cộng từ các tài khoản quảng cáo Facebook của Lavian.
- Bật / tạm dừng chiến dịch ngay trong bảng, có hỏi lại trước khi đổi.
- Trang báo token sắp hết hạn hoặc đã hết hạn: cập nhật biến môi trường được nêu tên trên máy chủ.
- Sự kiện chưa gửi được lên Meta: bấm {marketing.health.resend}.
- Số WhatsApp chưa nối Pancake thì chưa biết khách đến từ quảng cáo nào.`,
  },
  {
    id: "users",
    href: "/users",
    overview: "{nav.users} và {nav.permissions}: quản trị viên quản lý tài khoản và quyền.",
    detail: `
- Tạo tài khoản: {users.create}, nhập email, tên, mật khẩu, vai trò, bộ phận. Chưa gán bộ phận thì tài khoản chưa có quyền nào.
- Một người làm 2 bộ phận: mở drawer sửa người dùng, chọn {users.colExtraDepartment} (hiện chỉ có {users.dept_customer_care}). Người đó có quyền và tài liệu của cả hai; báo cáo và danh sách chọn nhân viên vẫn theo {users.colDepartment}. Telesales vốn đã có sẵn quyền chăm sóc khách hàng.
- {users.resetPassword}: đặt mật khẩu mới cho nhân viên. {users.ban}: khoá tài khoản, mất mọi quyền; {users.unban} để mở lại. Không tự khoá chính mình.
- {users.colSmaxId}: 24 ký tự, để trang {nav.care} biết nhân viên nào đã nhắn khách.
- {nav.permissions}: tích quyền theo bộ phận rồi bấm {users.saveChanges}, có hiệu lực ngay. Tích Thêm / Sửa hoặc Xoá thì tự có Xem, trừ lịch hẹn: Telesales sửa lịch được mà không cần xem {nav.appointments}.
- Trợ lý CRM trả lời theo quyền này: bộ phận mở được trang nào thì hỏi sâu được trang đó.`,
  },
  {
    id: "vouchers",
    href: "/vouchers",
    overview: "{nav.vouchers}: nhật ký voucher, dành cho quản trị viên.",
    detail: `
- Mỗi voucher một dòng: mã, khách, loại Telesales hay Sales, người tạo, thẻ đã dùng, trạng thái {vouchers.status_unused} / {vouchers.status_used} / {vouchers.status_cancelled}.
- Huỷ thẻ thì khách dùng voucher lại được cho thẻ khác.`,
  },
];

/** Người này xem được phần chi tiết của chủ đề không. */
export const canReadDetail = (t: Topic, v: Viewer) => (t.open ? t.open(v) : canEnter(t.href!, v));
