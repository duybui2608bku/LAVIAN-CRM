import { cardMe, loadCards } from "@/app/(app)/cards/data";
import { AppointmentsManager } from "@/components/appointments/appointments-manager";
import { openPage } from "@/lib/auth";
import { canSetVisitStatus } from "@/lib/appointments";
import { isSoldCard } from "@/lib/cards";
import { loadDeposits } from "@/lib/deposits";
import { instagramUsername } from "@/lib/customer-options";
import { SHEET_ENABLED, withoutSheetNotes } from "@/lib/sheet-data";
import { showSheetData } from "@/lib/sheet-data-server";
import { createClient } from "@/lib/supabase/server";
import { fetchAllResult, fetchByIds } from "@/lib/supabase/fetch-all";
import { VISIT_STATUSES, type Appointment, type AppointmentCustomer, type AppointmentStaff } from "@/types/appointment";
import type { Service } from "@/types/service";

export default async function AppointmentsPage({ searchParams }: {
  searchParams: Promise<{ customer?: string }>;
}) {
  const db = await createClient();
  const showSheet = await showSheetData();
  const [appointments, staff, services, params, profile, cardData, deposits] = await Promise.all([
    // fetchAllResult: đọc đủ mọi trang (PostgREST trả tối đa 1000 dòng/lần), id làm khoá phụ để phân trang ổn định.
    fetchAllResult((a, b) => {
      const q = db.from("clinic_appointments").select("id,customer_id,scheduled_at,booking_confirm,checked_in,visit_status,no_purchase_reason,no_purchase_note,service_categories,staff_id,sales_id,technician_id,notes,sales_notes")
        .is("deleted_at", null);
      // Lịch hẹn nhập từ sheet cũ chỉ hiện khi bật "Hiện dữ liệu sheet cũ" (luôn xem được ở hồ sơ 360°).
      return (showSheet ? q : q.is("sheet_ref", null)).order("scheduled_at").order("id").range(a, b);
    }),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
    db.from("services").select("*").order("sort_order"),
    searchParams,
    openPage("/appointments"),
    loadCards(db, showSheet), // thẻ liệu trình: cột Thẻ + Tài chính
    loadDeposits<{ full_name: string; phone: string | null }>(db, { customer: "full_name, phone", source: showSheet ? "all" : "crm" }), // ô Thực thu
  ]);
  // Chỉ khách mà lịch hẹn đang tải tham chiếu (+ khách ở ?customer=) — không kéo cả bảng khách (~4.000 dòng, sheet cũ chiếm 85%).
  // Ô chọn khách ở form Tạo lịch hẹn tự tải danh sách đủ khi mở (loadPickCustomers).
  const ids = (appointments.data as { customer_id: string }[]).map((a) => a.customer_id);
  if (params.customer) ids.push(params.customer);
  // Lý do "Đã đến không mua" hiện như 1 ghi chú Sales → cần người ghi + giờ, lấy từ nhật ký lịch (mới nhất đè cũ).
  const noPurchase = (appointments.data as Appointment[]).filter((a) => a.visit_status === "no_purchase").map((a) => a.id);
  const [customerRows, reasonLogs] = await Promise.all([fetchByIds(ids, (chunk) => db.from("customers")
    .select("id,full_name,phone,source,staff_id,deposit_amount,notes,region_code,address_detail,thread_link:thread->>link,other_channel,instagram_username:smax_data->customer->instagram->>username")
    .in("id", chunk).is("deleted_at", null)),
  fetchByIds(noPurchase, (chunk) => db.from("clinic_appointment_logs").select("appointment_id,actor_id,created_at")
    .in("appointment_id", chunk).or("changes->no_purchase_reason.not.is.null,changes->no_purchase_note.not.is.null").order("created_at"))]);
  const customers = { data: customerRows, error: null };
  const reasonLog = new Map(reasonLogs.map((l) => [l.appointment_id as string, { at: l.created_at as string, by_id: l.actor_id as string | null }]));
  const sold = new Set(cardData.cards.filter(isSoldCard).map((c) => c.appointment_id)); // lịch đã bán thẻ → Đã mua
  for (const result of [appointments, customers, staff, services]) {
    if (result.error) throw new Error(result.error.message);
  }
  return <AppointmentsManager
    key={params.customer ?? ""} // đang ở trang này mà bấm thông báo khách khác → lọc lại theo khách đó
    appointments={((appointments.data ?? []) as Appointment[]).map((a) => ({ ...a, has_card: sold.has(a.id), no_purchase_log: reasonLog.get(a.id) }))}
    // Chỉ lấy link hội thoại + username IG (không kéo nội dung) — cột Tin nhắn tải tin khi mở modal.
    customers={((customers.data ?? []) as AppointmentCustomer[]).map((c) => ({
      ...c,
      notes: withoutSheetNotes(c.notes, SHEET_ENABLED),
      instagram_username: instagramUsername(c.instagram_username),
    }))}
    staff={(staff.data ?? []) as AppointmentStaff[]}
    services={(services.data ?? []) as Service[]}
    initialCustomer={params.customer ?? ""}
    // Status được chọn: Sales/admin mọi trạng thái, Master chỉ "Đã thực hiện" (rỗng = không đổi được).
    visitChoices={VISIT_STATUSES.filter((s) => canSetVisitStatus(profile, s))}
    {...cardData}
    deposits={deposits}
    cardMe={cardMe(profile)}
  />;
}
