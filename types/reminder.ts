export type Reminder = {
  id: string;
  customer_id: string;
  remind_at: string;
  note: string;
  done_at: string | null;
  created_by: string | null;
  created_at: string;
};

/** Trạng thái hiển thị: quá hạn (đỏ) / hôm nay (cam) / sắp tới (xanh) / đã xong (xám). */
export type ReminderState = "overdue" | "today" | "upcoming" | "done";
