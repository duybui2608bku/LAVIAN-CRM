import type { AppointmentStaff } from "@/types/appointment";
import { BookingsManager, type BookingCustomer } from "@/components/appointments/bookings-manager";
import { instagramUsername } from "@/lib/customer-options";
import { openPage } from "@/lib/auth";
import { showSheetData } from "@/lib/sheet-data-server";
import { soldAppointmentIds } from "@/lib/sold-appointments";
import { createClient } from "@/lib/supabase/server";
import { fetchAllResult, fetchByIds } from "@/lib/supabase/fetch-all";
import type { Appointment } from "@/types/appointment";
import type { Service } from "@/types/service";

// Booking management: lấy theo lịch hẹn (clinic_appointments), không lọc theo stage khách nữa.
export default async function BookingsPage() {
  const db = await createClient();
  const showSheet = await showSheetData();
  const [appointments, staff, services, sold] = await Promise.all([
    // fetchAllResult: đọc đủ mọi trang (PostgREST trả tối đa 1000 dòng/lần), id làm khoá phụ để phân trang ổn định.
    fetchAllResult((a, b) => {
      const q = db.from("clinic_appointments")
        .select("id,customer_id,scheduled_at,booking_confirm,checked_in,visit_status,service_categories,service_ids,staff_id,sales_id,notes")
        .is("deleted_at", null);
      return (showSheet ? q : q.is("sheet_ref", null)).order("id").range(a, b); // lịch hẹn sheet cũ: chỉ khi bật switch
    }),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
    db.from("services").select("*").order("sort_order"),
    soldAppointmentIds(),
    openPage("/customers/bookings"),
  ]);
  // Chỉ khách mà lịch hẹn đang tải tham chiếu — cột của bảng. Ô chọn khách ở form Tạo lịch hẹn tự tải danh sách đủ khi mở.
  // Chỉ rút link / username, không kéo jsonb lớn.
  const customers = { data: await fetchByIds((appointments.data as { customer_id: string }[]).map((a) => a.customer_id), (chunk) => db.from("customers")
    .select("id,full_name,phone,source,staff_id,created_at,deposit_amount,payment_confirm_url,thread_link:thread->>link,other_channel,instagram_username:smax_data->customer->instagram->>username")
    .in("id", chunk).is("deleted_at", null)), error: null };
  for (const result of [appointments, customers, staff, services]) {
    if (result.error) throw new Error(result.error.message);
  }
  return (
    <BookingsManager
      appointments={((appointments.data ?? []) as Appointment[]).map((a) => ({ ...a, has_card: sold.has(a.id) }))}
      customers={((customers.data ?? []) as BookingCustomer[]).map((c) => ({
        ...c,
        instagram_username: instagramUsername(c.instagram_username),
      }))}
      staff={(staff.data ?? []) as AppointmentStaff[]}
      services={(services.data ?? []) as Service[]}
    />
  );
}
