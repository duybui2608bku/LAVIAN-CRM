import type { AppointmentStaff } from "@/types/appointment";
import { PotentialManager } from "@/components/customers/potential-manager";
import { CUSTOMER_OPTIONS, FOLLOW_UP_STAGES, instagramUsername } from "@/lib/customer-options";
import { openPage } from "@/lib/auth";
import { SHEET_ENABLED, withoutSheetNotes } from "@/lib/sheet-data";
import { createClient } from "@/lib/supabase/server";
import { fetchAllResult, must } from "@/lib/supabase/fetch-all";
import type { Customer } from "@/types/customer";

import { CUSTOMER_LIST_FIELDS } from "../customers-view";

// Khách tiềm năng: khách stage Tiềm năng + Cân nhắc + số khách chuyển đổi sang Booking hôm nay (giờ VN).
export default async function PotentialCustomersPage() {
  const supabase = await createClient();
  const todayVN = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  const startOfToday = new Date(`${todayVN}T00:00:00+07:00`).toISOString();

  const [customersRes, staffRes, convertedRes] = await Promise.all([
    // fetchAllResult: đọc đủ mọi trang (PostgREST trả tối đa 1000 dòng/lần), id làm khoá phụ để phân trang ổn định.
    fetchAllResult((a, b) => supabase
      .from("customers")
      .select(`${CUSTOMER_LIST_FIELDS}, potential_status`)
      .in("stage", FOLLOW_UP_STAGES)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }).order("id").range(a, b)),
    supabase
      .from("profiles")
      .select("id, user_name, avatar_url, department, status")
      .order("user_name", { ascending: true }),
    supabase
      .from("customers")
      .select("id", { count: "exact", head: true })
      .gte("converted_at", startOfToday)
      .is("deleted_at", null),
    openPage("/customers/potential"),
  ]);

  must(convertedRes); // head: true → không có data, chỉ kiểm lỗi trước khi đọc count
  const customers = ((customersRes.data ?? []) as unknown as Customer[]).map((c) => ({
    ...c,
    notes: withoutSheetNotes(c.notes, SHEET_ENABLED),
    instagram_username: instagramUsername(c.instagram_username),
  }));

  return (
    <PotentialManager
      customers={customers}
      staff={must(staffRes) as AppointmentStaff[]}
      options={CUSTOMER_OPTIONS}
      convertedToday={convertedRes.count ?? 0}
    />
  );
}
