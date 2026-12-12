import type { StaffRef } from "@/components/common/user-avatar";
import { FeedbackView } from "@/components/feedback/feedback-view";
import { getCurrentProfile } from "@/lib/auth";
import { addDays, rangeParam } from "@/lib/date-presets";
import { vnDay } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { FEEDBACK_FIELDS, type Feedback } from "@/types/feedback";
import { te } from "@/lib/errors/translate";

// Góp ý & Đề xuất (openspec `staff-feedback`): mọi user đăng nhập vào được (không thuộc cây phân quyền);
// RLS: người gửi thấy góp ý của mình, admin thấy tất cả. ?from=&to= lọc ngày gửi (mặc định cả tháng này);
// ?id= (link thông báo) mở sẵn drawer — góp ý ngoài khoảng ngày vẫn được nạp kèm.
export default async function FeedbackPage({ searchParams }: {
  searchParams: Promise<{ from?: string; to?: string; id?: string }>;
}) {
  const [profile, params, db] = await Promise.all([getCurrentProfile(), searchParams, createClient()]);
  if (!profile) throw new Error(await te("login"));
  const range = rangeParam(params, vnDay(new Date().toISOString()));
  const isAdmin = profile.role === "admin";
  // Không phải admin → chỉ góp ý của mình (RLS `feedbacks_read` cũng chặn y hệt; lọc thêm cho rõ ý).
  const feedbacks = () => {
    const q = db.from("feedbacks").select(FEEDBACK_FIELDS);
    return isAdmin ? q : q.eq("created_by", profile.id);
  };

  const [list, staff] = await Promise.all([
    feedbacks()
      // Ranh giới ngày theo giờ +07 (server chạy UTC).
      .gte("created_at", `${range.from}T00:00:00+07:00`)
      .lt("created_at", `${addDays(range.to, 1)}T00:00:00+07:00`)
      .order("created_at", { ascending: false }),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  if (list.error) throw new Error(list.error.message);
  if (staff.error) throw new Error(staff.error.message);

  const rows = (list.data ?? []) as unknown as Feedback[];
  const id = params.id && /^[0-9a-f-]{36}$/i.test(params.id) ? params.id : null;
  if (id && !rows.some((r) => r.id === id)) {
    const one = await feedbacks().eq("id", id).maybeSingle();
    if (one.error) throw new Error(one.error.message);
    if (one.data) rows.unshift(one.data as unknown as Feedback);
  }

  // Trao đổi theo thứ tự thời gian (ISO cùng múi → so chuỗi được).
  for (const r of rows) r.comments.sort((a, b) => a.created_at.localeCompare(b.created_at));

  return <FeedbackView rows={rows} staff={(staff.data ?? []) as StaffRef[]} range={range} openId={id}
    me={{ id: profile.id, isAdmin }} />;
}
