/**
 * Định nghĩa KPI dùng chung (sếp chốt 2026-11-27) — /reports, Báo cáo Telesales, pipeline /customers, Đặt lịch,
 * Quản lý bán hàng đều tính theo file này. Đổi định nghĩa → chỉ sửa ở đây.
 *  - Đặt lịch       = lịch hẹn có NGÀY TẠO trong kỳ (`bookedIn`).
 *  - Lịch hẹn       = trong số Booking tạo trong kỳ, lịch có ngày hẹn cũng trong kỳ (`scheduledIn`) — con của Booking, không trừ khỏi
 *                     Booking (chủ dự án chốt 2026-12-30; bảng nhân viên Telesales, Hiệu suất cá nhân). Biểu đồ và bảng ngày ở /reports cũng vậy,
 *                     xếp vào ngày tạo Booking (chốt 2026-12-31). Riêng ô số Lịch hẹn ở /reports đếm mọi
 *                     lịch có ngày hẹn trong kỳ (demo chốt cùng ngày): = Khách đến + Huỷ + Đổi + Không đến + chưa tới giờ.
 *  - Đã đến         = lịch có NGÀY HẸN trong kỳ và `visit_status` đã đến (`arrivedIn`).
 *  - Khách mua ở /reports = trong số Khách đến, lịch đã bán thẻ (`soldAppointmentIds`) → Khách mua + Không mua = Khách đến.
 *  - Mua (nơi khác) = thẻ liệu trình chưa huỷ TẠO trong kỳ. Tỉ lệ chốt ở Báo cáo Sales = Mua / khách có hẹn (lib/sales-report.ts).
 *  - Data           = khách TẠO trong kỳ, theo nguồn đang chọn (CRM / sheet cũ) — không trang nào tự cộng thêm nguồn khác.
 *  Đếm theo sự kiện trong kỳ, không theo nhóm khách → kỳ ngắn có thể > 100% (khách tháng trước đến tháng này).
 *  - Doanh thu      = giá trị thẻ chưa huỷ TẠO trong kỳ; Thực thu = tiền thu ở thẻ trong kỳ (chủ dự án chốt 2026-12-26).
 *  - Không đến      = lịch có NGÀY HẸN trong kỳ, đã qua giờ hẹn mà vẫn Chưa đến.
 *  - Huỷ / Đổi lịch = `visit_status` cancelled / rescheduled — nguồn duy nhất; `booking_confirm` chỉ còn Chờ / Đã xác nhận.
 *  - Đã xác nhận    = Telesales đã xác nhận, hoặc khách đã đến (chốt 2026-12-24).
 *  - Đặt cọc        = khách có tiền cọc > 0 (`customers.deposit_amount`, `hasDeposit`).
 * Ngày là chuỗi `YYYY-MM-DD` theo giờ VN/WIB (UTC+7). File thuần, không import runtime (node --test).
 */

/** Status tính là khách đã đến — khớp trigger DB `sync_appointment_checked_in` (checked_in). */
export const ARRIVED_STATUSES: readonly string[] = ["arrived", "in_progress", "done", "no_purchase"];
export const isArrived = (visitStatus: string) => ARRIVED_STATUSES.includes(visitStatus);
/** Bán thẻ được ở lịch này: khách đã đến; lịch "Đã đến không mua" phải đổi lại Đã đến trước (RPC create_treatment_card cũng chặn). */
export const canSellAt = (visitStatus: string) => isArrived(visitStatus) && visitStatus !== "no_purchase";

export const hasDeposit = (amount: number | string | null | undefined) => Number(amount ?? 0) > 0;

/** Timestamp ISO → ngày theo UTC+7. */
export const vnDay = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 10);

/** Timestamp có rơi vào khoảng ngày đang lọc không. Đầu khoảng trống = không giới hạn; đang lọc mà chưa có ngày → không khớp. */
export const dayInRange = (iso: string | null | undefined, from: string, to: string) => {
  if (!from && !to) return true;
  if (!iso) return false;
  const day = vnDay(iso);
  return (!from || day >= from) && (!to || day <= to);
};

/** Lịch được tính "Đặt lịch" trong kỳ [from, to]: tạo trong kỳ. */
export const bookedIn = (a: { created_at: string }, from: string, to: string) => {
  const day = vnDay(a.created_at);
  return day >= from && day <= to;
};

/** Lịch được tính "Lịch hẹn" trong kỳ [from, to]: Booking tạo trong kỳ và hẹn trong kỳ. */
export const scheduledIn = (a: { created_at: string; scheduled_at: string }, from: string, to: string) =>
  bookedIn(a, from, to) && dayInRange(a.scheduled_at, from, to);

/** Lịch được tính "Đã đến" trong kỳ [from, to]: ngày hẹn trong kỳ và khách đã đến. */
export const arrivedIn = (a: { scheduled_at: string; visit_status: string }, from: string, to: string) => {
  const day = vnDay(a.scheduled_at);
  return isArrived(a.visit_status) && day >= from && day <= to;
};

/** Trạng thái cột "Xác nhận lịch" (Telesales) — 4 giá trị hiển thị, nhưng Huỷ / Đổi lịch đọc từ visit_status; khách đã đến = Đã xác nhận. */
export type ConfirmStatus = "pending" | "confirmed" | "cancelled" | "rescheduled";
type CancelVisit = "cancelled" | "rescheduled";
const isCancelVisit = (v: string): v is CancelVisit => v === "cancelled" || v === "rescheduled";

export function confirmStatus(a: { booking_confirm: string; visit_status: string }): ConfirmStatus {
  if (isCancelVisit(a.visit_status)) return a.visit_status;
  return a.booking_confirm === "confirmed" || isArrived(a.visit_status) ? "confirmed" : "pending";
}

/**
 * Chọn ở cột Xác nhận lịch → giá trị ghi DB: Huỷ / Đổi lịch ghi `visit_status` (chỉ khi khách chưa đến);
 * Chờ / Đã xác nhận ghi `booking_confirm` và đưa lịch đang Huỷ / Đổi lịch về Chưa đến. null = không được (khách đã đến).
 */
export function confirmPatch(status: ConfirmStatus, visitStatus: string):
  { booking_confirm?: "pending" | "confirmed"; visit_status?: "waiting" | CancelVisit } | null {
  const notArrived = visitStatus === "waiting" || isCancelVisit(visitStatus);
  if (isCancelVisit(status)) return notArrived ? { visit_status: status } : null;
  return { booking_confirm: status, ...(isCancelVisit(visitStatus) ? { visit_status: "waiting" as const } : {}) };
}
