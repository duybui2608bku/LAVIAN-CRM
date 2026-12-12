import dayjs from "dayjs";

import type { Reminder, ReminderState } from "@/types/reminder";

/** Trạng thái lịch gọi lại so với `now` (ngày theo giờ máy — nhân viên ở cùng múi giờ cơ sở). */
export function reminderState(r: Pick<Reminder, "remind_at" | "done_at">, now: number): ReminderState {
  if (r.done_at) return "done";
  const at = dayjs(r.remind_at);
  if (at.isSame(now, "day")) return at.valueOf() < now ? "overdue" : "today";
  return at.valueOf() < now ? "overdue" : "upcoming";
}
