import type { StaffRef } from "@/components/common/user-avatar";
import type { CustomerNote, OtherChannel } from "./customer";
import type { TimelineNote } from "./note";

// Lịch hẹn chỉ lưu lịch đến của khách (tính doanh số Telesales). Tour KTV ở bảng `tours` (types/tour.ts).

/**
 * Trạng thái cột "Xác nhận lịch" (4 giá trị hiển thị, `confirmStatus` ở lib/kpi.ts). Huỷ / Đổi lịch lưu ở `visit_status`
 * (nguồn duy nhất, 2026-11-27); cột DB `booking_confirm` chỉ còn Chờ / Đã xác nhận (`BookingConfirm`).
 */
export const BOOKING_STATUSES = ["pending", "confirmed", "cancelled", "rescheduled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export type BookingConfirm = "pending" | "confirmed";
export const BOOKING_STATUS_COLORS: Record<BookingStatus, string> = {
  pending: "orange",
  confirmed: "green",
  cancelled: "red",
  rescheduled: "purple", // cùng màu với Status "Đổi lịch"
};

/** Status lịch hẹn (cột `visit_status`, Sales đổi). arrived/in_progress/done/no_purchase = đã đến (`checked_in`, trigger DB tính). */
export const VISIT_STATUSES = ["waiting", "arrived", "in_progress", "done", "no_purchase", "rescheduled", "cancelled"] as const;
export type VisitStatus = (typeof VISIT_STATUSES)[number];
/** Trạng thái hiện trên màn hình (`shownVisitStatus` ở lib/appointments.ts): thêm "Đã mua" = Đã đến + lịch có thẻ. Không lưu DB. */
export const SHOWN_VISIT_STATUSES = ["waiting", "arrived", "purchased", "in_progress", "done", "no_purchase", "rescheduled", "cancelled"] as const;
export type ShownVisitStatus = (typeof SHOWN_VISIT_STATUSES)[number];
export const VISIT_STATUS_COLORS: Record<ShownVisitStatus, string> = {
  waiting: "default",
  arrived: "blue",
  purchased: "cyan",
  in_progress: "gold",
  done: "green",
  no_purchase: "volcano",
  rescheduled: "purple",
  cancelled: "red",
};

/** Lý do "Đã đến không mua" — khớp check DB `clinic_appointments_no_purchase_reason_check`. `other` bắt buộc ghi chi tiết. */
export const NO_PURCHASE_REASONS = ["price", "thinking", "family", "fear", "not_suitable", "no_service", "no_time", "competitor", "other"] as const;
export type NoPurchaseReason = (typeof NO_PURCHASE_REASONS)[number];

export interface Appointment {
  id: string;
  customer_id: string;
  scheduled_at: string;
  booking_confirm: BookingConfirm; // Telesales gọi lại xác nhận lịch — Huỷ / Đổi lịch xem visit_status
  checked_in: boolean; // chỉ đọc — DB tính từ visit_status
  visit_status: VisitStatus;
  has_card?: boolean; // lịch có thẻ chưa huỷ, chưa hoàn hết tiền (`isSoldCard`), server ghép vào (không phải cột DB)
  no_purchase_reason?: NoPurchaseReason | null; // chỉ có khi visit_status = no_purchase (trigger DB tự xoá)
  no_purchase_note?: string | null;
  no_purchase_log?: { at: string; by_id: string | null }; // lần ghi lý do gần nhất (từ nhật ký) — trang Quản lý bán hàng ghép vào
  service_categories: string[]; // nhóm dịch vụ Telesales chọn khi tạo lịch
  service_ids: string[]; // dịch vụ chi tiết — điền sau
  staff_id: string | null; // chăm sóc khách hàng
  sales_id: string | null; // nhân viên bộ phận Sales phụ trách lịch
  technician_id: string | null; // Master / KTV làm lịch (bộ phận technician)
  notes: TimelineNote[]; // ghi chú lịch hẹn (Telesales) dạng timeline
  sales_notes: TimelineNote[]; // ghi chú Sales dạng timeline
}

/** Nhân viên cho ô chọn (kèm trạng thái + bộ phận để lọc). */
export type AppointmentStaff = StaffRef & { status: string; department: string | null };

export type AppointmentCustomer = {
  id: string;
  full_name: string;
  phone: string;
  source: string | null;
  staff_id?: string | null; // CSKH của khách — mặc định cho lịch hẹn mới
  thread_link?: string | null; // link hội thoại SMAX (customers.thread->>link)
  instagram_username?: string | null; // username IG (smax_data->customer->instagram->>username) — cột Nguồn
  deposit_amount?: number | null; // tiền cọc của khách — dòng Deposit cột Tài chính
  other_channel?: OtherChannel | null; // kênh thứ hai — cột Nguồn 2 hàng
  notes?: CustomerNote[] | null; // ghi chú Telesales của khách (customers.notes) — cột Note Telesales
  region_code?: string | null; // khu vực (tỉnh / huyện) — sửa ở drawer lịch hẹn
  address_detail?: string | null; // địa chỉ chi tiết — sửa ở drawer lịch hẹn
};

/** Trường lịch hẹn được log (khớp trigger `log_clinic_appointment_change`; tiền + note/sales_note chỉ còn ở log cũ). */
export type AppointmentLogField = "scheduled_at" | "booking_confirm" | "checked_in" | "visit_status" | "no_purchase_reason" | "no_purchase_note"
  | "service_categories" | "service_ids" | "staff_id" | "sales_id" | "technician_id" | "bill_amount" | "paid_amount" | "note" | "sales_note";

/** 1 dòng `clinic_appointment_logs` — actor_id null = ghi qua admin client (Form SMAX). */
export interface AppointmentLog {
  id: string;
  appointment_id: string;
  action: "create" | "update" | "delete";
  changes: Partial<Record<AppointmentLogField, { old: unknown; new: unknown }>>;
  actor_id: string | null;
  created_at: string;
  appointment: { scheduled_at: string } | null;
}

/** Patch gửi server: `booking_confirm` dạng 4 trạng thái của cột Xác nhận lịch — server tự ghi Huỷ / Đổi lịch vào visit_status. */
export type AppointmentPatch = Partial<Pick<Appointment,
  "scheduled_at" | "visit_status" | "no_purchase_reason" | "no_purchase_note" | "service_categories" | "service_ids" | "staff_id" | "sales_id" | "technician_id"
>> & { booking_confirm?: BookingStatus };
