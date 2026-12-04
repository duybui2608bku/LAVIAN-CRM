// Hàm thuần cho hồ sơ khách 360° (có node --test). Không import giá trị qua "@/" (node --test không hiểu alias).
import type { PortraitEntry, PortraitField, ViewerRole } from "@/types/customer-360";

type Viewer = { role: string; department: string | null } | null | undefined;

/** Vai trò hiển thị theo bộ phận của tài khoản đang đăng nhập. */
export function customerRole(profile: Viewer): ViewerRole {
  if (profile?.role === "admin") return "admin";
  if (profile?.department === "technician" || profile?.department === "technician_leader") return "master";
  if (profile?.department === "sales" || profile?.department === "sales_leader") return "sales";
  return "telesales";
}

/**
 * Ma trận quyền xem hồ sơ 360° — NƠI DUY NHẤT quyết định bộ phận thấy phần nào (openspec c360-access-matrix, chốt 2026-12-03).
 * finance = tiền thẻ / cọc / thanh toán; photos = ảnh trước/sau; messages = tin nhắn SMAX + tóm tắt AI;
 * ownAppointments = chỉ lịch hẹn mình làm Master; edit = ghi chân dung / nhu cầu / ghi chú (false = chỉ xem).
 * Thẻ, DV, lịch trình tour (không tiền) và thông tin cơ bản: mọi bộ phận mở được 360°.
 */
export type C360Access = { finance: boolean; photos: boolean; messages: boolean; ownAppointments: boolean; edit: boolean };

/** Quyền mở 360° — có 1 trong các quyền này (khớp `getCustomer360`). */
export const C360_OPEN = ["customers.view", "appointments.view", "appointments.edit", "cards.view", "care.view", "tour.view"] as const;

export function c360Access(profile: Viewer): C360Access {
  const dept = profile?.role === "admin" ? "admin" : profile?.department ?? null;
  switch (dept) {
    case "admin":
    case "telesales_leader":
    case "sales":
    case "sales_leader": return { finance: true, photos: true, messages: true, ownAppointments: false, edit: true };
    case "technician": return { finance: false, photos: true, messages: false, ownAppointments: true, edit: false };
    case "technician_leader": return { finance: false, photos: true, messages: false, ownAppointments: false, edit: false };
    default: return { finance: false, photos: false, messages: true, ownAppointments: false, edit: true }; // Telesales / CSKH / chưa gán bộ phận
  }
}

/** Đơn hiện tại (nút "Chuyển sang nhập liệu"): lịch sắp tới sớm nhất, không có thì lịch đã qua gần nhất. */
export function currentAppointment<T extends { scheduled_at: string }>(appointments: T[], now: number): T | null {
  const at = (a: T) => Date.parse(a.scheduled_at);
  const upcoming = appointments.filter((a) => at(a) >= now).sort((a, b) => at(a) - at(b));
  return upcoming[0] ?? appointments.filter((a) => at(a) < now).sort((a, b) => at(b) - at(a))[0] ?? null;
}

/** Bản mới nhất của từng mục chân dung. */
export function latestPortrait(entries: PortraitEntry[]): Partial<Record<PortraitField, PortraitEntry>> {
  const out: Partial<Record<PortraitField, PortraitEntry>> = {};
  for (const e of entries) {
    const cur = out[e.field];
    if (!cur || Date.parse(e.created_at) > Date.parse(cur.created_at)) out[e.field] = e;
  }
  return out;
}

/** Nội dung chân dung theo ngôn ngữ giao diện: tiếng Việt → `text`, còn lại → bản tiếng Anh nếu AI có điền. */
export function portraitText(entry: Pick<PortraitEntry, "text" | "text_en">, locale: string): string {
  return locale !== "vi" && entry.text_en ? entry.text_en : entry.text;
}

/** Gộp nhiều nguồn vào 1 dòng thời gian, mới nhất trước; mỗi mục gắn `kind` để lọc. */
export function mergeTimeline<K extends string, T extends { at: string }>(groups: { kind: K; items: T[] }[]) {
  return groups.flatMap(({ kind, items }) => items.map((item) => ({ kind, ...item })))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
