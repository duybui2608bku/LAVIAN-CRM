import dayjs from "dayjs";

import { formatRupiah } from "./currency.ts";

/** Dòng bảng `notifications` (chữ dựng ở client theo kind + data — migration 20261128100000). */
export type AppNotification = {
  id: string;
  kind: string;
  data: Record<string, unknown>;
  link: string | null;
  ref: string | null;
  read_at: string | null;
  created_at: string;
};

export type NotificationIcon = "calendar" | "phone" | "digest" | "tour" | "card" | "document" | "feedback" | "leave";

export const notificationIcon = (kind: string): NotificationIcon =>
  kind.endsWith("_digest") ? "digest"
    : kind === "follow_up_due" ? "phone"
      : kind.startsWith("tour_") ? "tour"
        : kind.startsWith("card_") ? "card"
          : kind.startsWith("document_") ? "document"
            : kind.startsWith("feedback_") ? "feedback"
              : kind.startsWith("leave_") ? "leave"
                : "calendar";

type Part = [key: string, values?: Record<string, string | number>];

const str = (v: unknown) => (v == null || v === "" ? "—" : String(v));
const time = (v: unknown) => (v ? dayjs(String(v)).format("DD-MM HH:mm") : "—");
const day = (v: unknown) => (v ? dayjs(String(v)).format("DD-MM") : "—");
const count = (v: unknown) => Number(v ?? 0);

/** Tổng hợp "hôm nay N · M quá hạn": bỏ phần = 0. */
const digest = (d: Record<string, unknown>, todayKey: string, overdueKey: string): Part[] =>
  [count(d.today) ? [todayKey, { n: count(d.today) }] as Part : null,
    count(d.overdue) ? [overdueKey, { n: count(d.overdue) }] as Part : null].filter((p): p is Part => !!p);

/** Khoá i18n (namespace `notify`) + tham số của 1 thông báo; nhiều phần nối bằng " · ". Kind lạ → []. */
export function notificationParts(n: Pick<AppNotification, "kind" | "data">, money: (idr: number) => string = formatRupiah): Part[] {
  const d = n.data ?? {};
  const customer = str(d.customer);
  switch (n.kind) {
    case "reminder_digest": return digest(d, "reminderToday", "reminderOverdue");
    case "follow_up_digest": return digest(d, "followUpToday", "followUpOverdue");
    case "journey_digest": // CSKH thẻ: liệu trình hôm nay / quá hạn + khách cần hỏi thăm
      return [...digest(d, "journeyToday", "journeyOverdue"), ...(count(d.care) ? [["careWaiting", { n: count(d.care) }] as Part] : [])];
    case "reminder_assigned": return [["reminderAssigned", { by: str(d.by), customer, time: time(d.remind_at) }]];
    case "follow_up_due": return [["followUpDue", { customer, time: time(d.follow_up_at) }]];
    case "appointment_created":
    case "appointment_assigned":
    case "appointment_arrived":
    case "appointment_rescheduled":
    case "appointment_cancelled":
      return [[n.kind, { customer, time: time(d.scheduled_at) }]];
    case "tour_pending":
    case "tour_assigned":
    case "tour_rescheduled":
    case "tour_cancelled":
      return [[n.kind, { customer, date: day(d.tour_date) }]];
    case "card_created":
    case "card_payment":
    case "card_cancelled":
      return [[n.kind, { customer, code: str(d.code), amount: money(count(d.amount)) }]];
    case "card_refund_requested":
      return [[n.kind, { by: str(d.by), customer, code: str(d.code), amount: money(count(d.amount)) }]];
    case "card_refund_rejected":
      return [[n.kind, { customer, code: str(d.code), amount: money(count(d.amount)) }]];
    case "card_refunded":
      return [[d.service ? "card_refunded_service" : "card_refunded",
        { customer, code: str(d.code), amount: money(count(d.amount)), service: str(d.service) }]];
    case "document_new":
    case "document_comment":
    case "document_reply":
      return [[n.kind, { by: str(d.by), title: str(d.title) }]];
    // Góp ý & Đề xuất (migration 20261205100000): chữ theo loại / trạng thái mới.
    case "feedback_new":
      return [[`feedback_new_${d.kind === "suggestion" ? "suggestion" : "feedback"}`, { by: str(d.by), title: str(d.title) }]];
    case "feedback_status":
      return [[`feedback_status_${str(d.status)}`, { title: str(d.title) }]];
    case "feedback_comment":
      return [[n.kind, { by: str(d.by), title: str(d.title) }]];
    // Nghỉ phép (migration 20261208100000 + 20261210170000): đơn mới → admin + Leader Telesales; duyệt / từ chối / huỷ → người xin.
    case "leave_requested":
    case "leave_auto_approved": // đủ điều kiện, hệ thống tự duyệt (20261222100000) → báo người duyệt để biết
    case "leave_approved":
    case "leave_rejected":
    case "leave_cancelled": {
      const range = d.start_date === d.end_date ? day(d.start_date) : `${day(d.start_date)} → ${day(d.end_date)}`;
      return [[n.kind, { by: str(d.by), range }], ...(d.note ? [["leaveNote", { note: str(d.note) }] as Part] : [])];
    }
    default: return [];
  }
}

/**
 * Thêm thông báo mới (realtime) vào đầu danh sách. Bản CHƯA ĐỌC cùng `ref` bị thay — khớp DB (notify_users xoá
 * bản chưa đọc cùng ref trước khi chèn), nên tải lại trang vẫn y như vậy.
 */
export function mergeNotification(list: AppNotification[], n: AppNotification, limit: number) {
  const rest = n.ref ? list.filter((x) => x.read_at || x.ref !== n.ref) : list;
  return [n, ...rest.filter((x) => x.id !== n.id)].slice(0, limit);
}

export type NotificationDay = "today" | "yesterday" | "earlier";

/** Chia danh sách (mới nhất trước) thành Hôm nay / Hôm qua / Trước đó theo giờ máy, bỏ nhóm rỗng. */
export function groupByDay(list: AppNotification[], now = dayjs()): [NotificationDay, AppNotification[]][] {
  const dayOf = (n: AppNotification): NotificationDay => {
    const at = dayjs(n.created_at);
    if (!at.isBefore(now, "day")) return "today";
    return at.isSame(now.subtract(1, "day"), "day") ? "yesterday" : "earlier";
  };
  return (["today", "yesterday", "earlier"] as const)
    .map((day): [NotificationDay, AppNotification[]] => [day, list.filter((n) => dayOf(n) === day)])
    .filter(([, items]) => items.length > 0);
}

/** Ngày hôm nay (YYYY-MM-DD) theo UTC+7 — cùng mốc với cron / trang Đến hạn. */
export const todayUtc7 = (now = Date.now()) => new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
