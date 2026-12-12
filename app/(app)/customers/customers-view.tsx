import { createClient } from "@/lib/supabase/server";
import { fetchAll, fetchAllResult, must } from "@/lib/supabase/fetch-all";
import { showSheetData } from "@/lib/sheet-data-server";
import { CustomersManager } from "@/components/customers/customers-manager";
import type { PipelineAppointment } from "@/components/customers/customer-pipeline";
import type { AppointmentStaff } from "@/components/appointments/appointments-manager";
import type { Customer } from "@/types/customer";
import { CUSTOMER_OPTIONS, instagramUsername } from "@/lib/customer-options";

export const CUSTOMER_LIST_FIELDS =
  "id, smax_customer_id, full_name, phone, social_name, picture, thread, source, stage, " +
  "staff_id, sales_id, first_contact, notes, created_at, updated_at, deleted_at, deposit_amount, payment_confirm_url, region_code, address_detail, rating, follow_up_at, service_categories, " +
  "other_channel, referrer_id, sheet_ref, instagram_username:smax_data->customer->instagram->>username";

// Trang Khách hàng (/customers).
export async function CustomersView() {
  const supabase = await createClient();
  const showSheet = await showSheetData();
  const [customersRes, staffRes, appointmentsRes, sheetDays] = await Promise.all([
    // fetchAllResult: đọc đủ mọi trang (PostgREST trả tối đa 1000 dòng/lần), id làm khoá phụ để phân trang ổn định.
    // Builder tạo mới mỗi lô (các lô chạy song song — dùng chung 1 builder sẽ bị ghi đè range).
    fetchAllResult((a, b) => {
      // Không tải smax_data/tags (jsonb lớn, trang không dùng) — chỉ rút username IG bằng JSON path.
      // Ẩn sheet cũ (~3.500 khách, ~2,6 MB): không gửi xuống — gõ tìm thì hỏi DB riêng (searchSheetCustomers).
      let q = supabase.from("customers").select(CUSTOMER_LIST_FIELDS).is("deleted_at", null);
      if (!showSheet) q = q.is("sheet_ref", null);
      return q.order("created_at", { ascending: false }).order("id").range(a, b);
    }),
    supabase
      .from("profiles")
      .select("id, user_name, avatar_url, department, status")
      .order("user_name", { ascending: true }),
    // Lịch hẹn cho pipeline + cột Lịch hẹn / Sales Status.
    // Lịch hẹn sheet cũ (~9.300 dòng) chỉ tải khi bật "Hiện dữ liệu sheet cũ" (lịch sử luôn xem ở 360°).
    fetchAllResult((a, b) => {
      const q = supabase.from("clinic_appointments")
        .select("customer_id, created_at, scheduled_at, checked_in, visit_status, service_categories")
        .is("deleted_at", null);
      return (showSheet ? q : q.is("sheet_ref", null)).order("id").range(a, b);
    }),
    // Pipeline đếm cả khách sheet đang ẩn → chỉ gửi ngày tạo của chúng (~45 KB thay vì cả dòng).
    showSheet ? [] : fetchAll<{ created_at: string }>((a, b) => supabase.from("customers").select("created_at")
      .is("deleted_at", null).not("sheet_ref", "is", null).order("id").range(a, b)),
  ]);

  const customers = ((customersRes.data ?? []) as unknown as Customer[]).map((c) => ({
    ...c,
    instagram_username: instagramUsername(c.instagram_username),
  }));

  return (
    <CustomersManager
      customers={customers}
      staff={must(staffRes) as AppointmentStaff[]}
      options={CUSTOMER_OPTIONS}
      appointments={(appointmentsRes.data as PipelineAppointment[]) ?? []}
      sheetDays={sheetDays.map((c) => c.created_at.slice(0, 10))}
    />
  );
}
