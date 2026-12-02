import { CareCardsTable, type CareRow } from "@/components/care/care-cards-table";
import type { StaffRef } from "@/components/common/user-avatar";
import { requirePermission } from "@/lib/auth";
import { careTasks, nextTours, type CareSource } from "@/lib/care";
import { todayUtc7 } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";
import type { ServiceDetail } from "@/lib/tours";
import { TELESALES_DEPARTMENTS } from "@/types/user";

/**
 * Chăm sóc khách hàng → Thẻ liệu trình: khách cần hỏi thăm sau tour + đến hạn liệu trình (kiểm tra Laser / Dặm),
 * kèm tour tiếp theo. Telesales không đọc được thẻ / tour → RPC `journey_due_source` (security definer, không trả tiền);
 * tính ở server, chỉ gửi dòng cần làm xuống client.
 */
export default async function CareCardsPage() {
  const profile = await requirePermission("care.view");
  const today = todayUtc7();
  const db = await createClient();
  const [source, services, staff] = await Promise.all([
    db.rpc("journey_due_source", { p_since: `${today}T00:00:00+07:00` }),
    db.from("services").select("id,name"),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  for (const result of [source, services, staff]) if (result.error) throw new Error(result.error.message);

  const src: CareSource = (source.data as CareSource | null) ?? { cards: [], tours: [], customers: [], checkins: [] };
  const customers = new Map(src.customers.map((c) => [c.id, c]));
  const serviceName = new Map((services.data ?? []).map((s) => [s.id as string, s.name as string]));
  const itemService = new Map(src.cards.flatMap((c) => c.items.map((i) => [i.id, serviceName.get(i.service_id) ?? "—"] as const)));
  const upsale = new Set(src.cards.flatMap((c) => c.items.filter((i) => i.is_upsale).map((i) => i.id)));
  const next = nextTours(src, today);
  const tourInfo = (t: CareSource["tours"][number]) => ({
    tour_date: t.tour_date, service_detail: t.service_detail as ServiceDetail | null, service_session: t.service_session, technician_id: t.technician_id,
    planned: !!t.planned, service: (t.card_item_id && itemService.get(t.card_item_id)) || "—",
    upsale: !!t.card_item_id && upsale.has(t.card_item_id),
  });

  const rows: CareRow[] = careTasks(src, today).flatMap((task) => {
    const customer = customers.get(task.customer_id);
    if (!customer) return [];
    const upcoming = next.get(task.customer_id);
    return [{
      key: task.key, task: task.task, n: task.n, date: task.date, customer,
      last: tourInfo(task.last), service: itemService.get(task.item_id) ?? "—", next: upcoming ? tourInfo(upcoming) : null,
    }];
  });

  return <CareCardsTable rows={rows} checkins={src.checkins ?? []} today={today} staff={(staff.data ?? []) as StaffRef[]}
    me={{ id: profile.id, admin: profile.role === "admin", telesales: TELESALES_DEPARTMENTS.includes(profile.department ?? ""),
      canEdit: profile.permissions.includes("care.edit") }} />;
}
