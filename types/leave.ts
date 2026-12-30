// Đơn xin nghỉ phép (openspec `staff-leave-requests`, migration 20261208100000).

export const LEAVE_KINDS = ["annual", "sick", "unpaid", "other"] as const;
export type LeaveKind = (typeof LEAVE_KINDS)[number];

export const LEAVE_PERIODS = ["full", "morning", "afternoon"] as const;
export type LeavePeriod = (typeof LEAVE_PERIODS)[number];

export const LEAVE_STATUSES = ["pending", "approved", "rejected", "cancelled"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

/** Màu Tag antd theo trạng thái. */
export const LEAVE_STATUS_COLOR: Record<LeaveStatus, string> = {
  pending: "gold",
  approved: "green",
  rejected: "red",
  cancelled: "default",
};

/** Màu loại nghỉ (thanh trên lịch + chấm) — luôn đi kèm chữ, không chỉ dựa vào màu. */
export const LEAVE_KIND_COLOR: Record<LeaveKind, string> = {
  annual: "var(--primary)",
  sick: "var(--destructive)",
  unpaid: "var(--warning)",
  other: "var(--muted-foreground)",
};

/** Điều kiện tự duyệt chưa đạt lúc gửi đơn (trigger DB ghi, migration 20261222100000); rỗng = đủ điều kiện. */
export const LEAVE_FLAGS = ["short_notice", "team_conflict", "weekend_limit"] as const;
export type LeaveFlag = (typeof LEAVE_FLAGS)[number];

export type LeaveRequest = {
  id: string;
  user_id: string;
  kind: LeaveKind;
  start_date: string; // YYYY-MM-DD
  end_date: string;
  period: LeavePeriod;
  reason: string;
  status: LeaveStatus;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  review_flags: LeaveFlag[];
};

export const LEAVE_FIELDS =
  "id,user_id,kind,start_date,end_date,period,reason,status,review_note,reviewed_by,reviewed_at,created_at,review_flags";

export type LeaveInput = Pick<LeaveRequest, "kind" | "start_date" | "end_date" | "period" | "reason">;
