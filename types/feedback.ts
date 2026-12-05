import type { UserDepartment } from "@/types/user";

// Góp ý & Đề xuất của nhân viên (openspec `staff-feedback`, migration 20261205100000).

export const FEEDBACK_KINDS = ["feedback", "suggestion"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_STATUSES = ["new", "in_progress", "resolved", "rejected"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

/** Màu Tag antd theo trạng thái. */
export const FEEDBACK_STATUS_COLOR: Record<FeedbackStatus, string> = {
  new: "blue",
  in_progress: "gold",
  resolved: "green",
  rejected: "default",
};

export const FEEDBACK_MAX_IMAGES = 6;

export type FeedbackComment = {
  id: string;
  user_id: string;
  body: string | null;
  status: FeedbackStatus | null; // khác null = admin đổi trạng thái
  created_at: string;
};

export type Feedback = {
  id: string;
  kind: FeedbackKind;
  title: string;
  body: string;
  images: string[];
  department: UserDepartment | null;
  status: FeedbackStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
  comments: FeedbackComment[];
};

export const FEEDBACK_FIELDS =
  "id,kind,title,body,images,department,status,created_by,created_at,updated_at,comments:feedback_comments(id,user_id,body,status,created_at)";

export type FeedbackInput = { kind: FeedbackKind; title: string; body: string; images: string[] };
