import { cookies } from "next/headers";

import { CareCardsTable, type CareRow, type ChatState, type TourInfo } from "@/components/care/care-cards-table";
import type { AppointmentStaff } from "@/types/appointment";
import { requirePermission } from "@/lib/auth";
import { careDeadline, careOwnerCookie, careReminders, careTasks, initialOwner, nextTours, tourState, toursByCustomer, type CareSource } from "@/lib/care";
import { todayUtc7 } from "@/lib/notifications";
import { threadSnapshots } from "@/lib/smax-messages";
import { createClient } from "@/lib/supabase/server";
import { hhmm, type ServiceDetail } from "@/lib/tours";
import { TELESALES_DEPARTMENTS } from "@/types/user";

/**
 * Chăm sóc khách hàng → Thẻ liệu trình: khách cần hỏi thăm sau tour + đến hạn liệu trình (kiểm tra Laser / Dặm),
 * kèm tour tiếp theo. Telesales không đọc được thẻ / tour → RPC `journey_due_source` (security definer, không trả tiền);
 * tính ở server, chỉ gửi dòng cần làm xuống client.
 * Hỏi thăm (48h sau giờ tour) / Nhắc trước tour (hạn T−3 ngày): "đã nhắn" = có tin Lavian gửi trên SMAX (30 tin gần nhất).
 * Cột Liên hệ: tin cuối của hội thoại SMAX (khách hay nhân viên nhắn — `author_id` ↔ `profiles.smax_user_id`).
 */
export default async function CareCardsPage() {
  const profile = await requirePermission("care.view");
  const today = todayUtc7();
  const db = await createClient();
  const [source, services, staff] = await Promise.all([
    db.rpc("journey_due_source", { p_since: `${today}T00:00:00+07:00` }),
    db.from("services").select("id,name"),
    db.from("profiles").select("id,user_name,avatar_url,status,department,smax_user_id").order("user_name"),
  ]);
  for (const result of [source, services, staff]) if (result.error) throw new Error(result.error.message);

  const src: CareSource = (source.data as CareSource | null) ?? { cards: [], tours: [], customers: [], checkins: [] };
  const profiles = staff.data ?? [];
  const bySmax = new Map(profiles.filter((p) => p.smax_user_id).map((p) => [p.smax_user_id as string, p.id]));
  const { rows, journeys, chats, now } = await careRows(src, services.data ?? [], today, bySmax);

  const telesales = TELESALES_DEPARTMENTS.includes(profile.department ?? "");
  const savedOwner = initialOwner((await cookies()).get(careOwnerCookie(profile.id))?.value,
    profiles.filter((p) => p.status !== "banned").map((p) => p.id), telesales ? profile.id : "");

  return <CareCardsTable savedOwner={savedOwner} rows={rows} journeys={journeys} chats={chats} checkins={src.checkins ?? []} today={today} now={now}
    staff={profiles.map(({ id, user_name, avatar_url, status, department }) => ({ id, user_name, avatar_url, status, department })) as AppointmentStaff[]}
    me={{ id: profile.id, admin: profile.role === "admin",
      canEdit: profile.permissions.includes("care.edit") }} />;
}

/**
 * Dòng việc CSKH + hạn nhắn SMAX + tin cuối hội thoại (mọi khách trong bảng, kể cả tab Đã hỏi thăm) + lịch trình tour của khách
 * có việc (drawer CSKH). `now` = giờ tính hạn. `bySmax`: id tài khoản SMAX → id nhân viên CRM.
 */
async function careRows(src: CareSource, services: { id: string; name: string }[], today: string, bySmax: Map<string, string>) {
  const customers = new Map(src.customers.map((c) => [c.id, c]));
  const serviceName = new Map(services.map((s) => [s.id, s.name]));
  const itemService = new Map(src.cards.flatMap((c) => c.items.map((i) => [i.id, serviceName.get(i.service_id) ?? "—"] as const)));
  const upsale = new Set(src.cards.flatMap((c) => c.items.filter((i) => i.is_upsale).map((i) => i.id)));
  const next = nextTours(src, today);
  const tourInfo = (t: CareSource["tours"][number]): TourInfo => ({
    id: t.id, state: tourState(t, today), tour_date: t.tour_date, tour_time: hhmm(t.tour_time), service_detail: t.service_detail as ServiceDetail | null, service_session: t.service_session, technician_id: t.technician_id,
    planned: !!t.planned, service: (t.card_item_id && itemService.get(t.card_item_id)) || "—",
    upsale: !!t.card_item_id && upsale.has(t.card_item_id),
  });

  const tasks = [...careTasks(src, today), ...careReminders(src, today)].sort((a, b) => a.date.localeCompare(b.date));
  // Đọc SMAX 1 lần / hội thoại (khách có việc + khách vừa hỏi thăm): hạn nhắn + tin cuối cột Liên hệ.
  const threadOf = new Map([...src.customers, ...(src.checkins ?? []).map((c) => c.customer)]
    .filter((c) => c.thread_link).map((c) => [c.id, c.thread_link as string]));
  const needed = new Set([...tasks.map((x) => x.customer_id), ...(src.checkins ?? []).map((c) => c.customer_id)]);
  const snaps = await threadSnapshots([...needed].flatMap((id) => threadOf.get(id) ?? []));
  const now = Date.now();
  // Thiếu khoá = khách không có hội thoại SMAX; "error" = không đọc được; "empty" = hội thoại chưa có tin.
  const chats: Record<string, ChatState> = Object.fromEntries([...needed].flatMap((id) => {
    const link = threadOf.get(id);
    if (!link) return [];
    const snap = snaps.get(link);
    const m = snap?.last;
    return [[id, !snap ? "error" : !m ? "empty" : {
      out: m.out, text: m.text.slice(0, 300), at: Date.parse(m.at), images: m.images.length, files: m.files,
      by: m.author ? (bySmax.get(m.author) ?? null) : null,
    }]];
  }));

  const rows: CareRow[] = tasks.flatMap((task) => {
    const customer = customers.get(task.customer_id);
    if (!customer) return [];
    const upcoming = next.get(task.customer_id);
    const link = customer.thread_link;
    return [{
      key: task.key, task: task.task, n: task.n, date: task.date, customer,
      last: tourInfo(task.last), service: itemService.get(task.item_id) ?? "—", next: upcoming ? tourInfo(upcoming) : null,
      deadline: careDeadline(task, (link && snaps.get(link)?.lastOutAt) || null, now),
    }];
  });
  // Lịch trình tour (mọi tour của thẻ hiệu lực, cũ → mới) chỉ của khách đang có việc / vừa được hỏi thăm.
  const byCustomer = toursByCustomer(src);
  const journeys: Record<string, TourInfo[]> = Object.fromEntries([...new Set([...rows.map((r) => r.customer.id), ...(src.checkins ?? []).map((c) => c.customer_id)])].map((id) => [id,
    (byCustomer.get(id) ?? []).map(tourInfo)
      .sort((a, b) => a.tour_date.localeCompare(b.tour_date) || (a.tour_time ?? "").localeCompare(b.tour_time ?? ""))]));
  return { rows, journeys, chats, now };
}
