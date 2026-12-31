import { Page } from "@/components/layout/page";
import { PerformanceTabs } from "@/components/reports/performance-tabs";
import { TelesalesPersonalView } from "@/components/reports/telesales-personal-view";
import { openPage } from "@/lib/auth";
import { vnToday } from "@/lib/cards";
import { presetRange } from "@/lib/date-presets";
import { telesalesReportScope } from "@/lib/permissions";
import { rangeError } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { must } from "@/lib/supabase/fetch-all";
import { TELESALES_DEPARTMENTS } from "@/types/user";
import type { StaffRef } from "@/components/common/user-avatar";

import { getPersonalData } from "./actions";

/** `?staff=&from=&to=`: bấm tên ở bảng Hiệu suất nhân viên Telesales. */
export default async function PerformancePage({ searchParams }: { searchParams: Promise<{ staff?: string; from?: string; to?: string }> }) {
  const me = await openPage("/customers/performance");
  const { staff: asked, from = "", to = "" } = await searchParams;
  let staff: StaffRef[] | null = null; // null = chỉ xem số của mình, không có ô chọn người
  if (telesalesReportScope(me) === "team") {
    const db = await createClient();
    const rows = must(await db.from("profiles").select("id, user_name, avatar_url, smax_user_id, department, status").order("user_name")) as
      (StaffRef & { smax_user_id: string | null })[];
    // Cùng danh sách với bảng nhân viên của Báo cáo Telesales.
    staff = rows
      .filter((p) => p.smax_user_id || (p.status === "active" && TELESALES_DEPARTMENTS.includes(p.department ?? "")))
      .map(({ id, user_name, avatar_url }) => ({ id, user_name, avatar_url }));
  }
  // Trưởng nhóm cũng là Telesales: mở ra là số của mình. Quản trị viên: cả đội.
  const own = TELESALES_DEPARTMENTS.includes(me.department ?? "") ? me.id : "";
  const initialStaff = staff?.find((s) => s.id === asked)?.id ?? own;
  const range = rangeError(from, to) ? presetRange("last7", vnToday()) : { from, to };
  // Tải sẵn ở server: trang hiện ra là có số, không chờ trình duyệt gọi thêm lượt nữa.
  const initial = await getPersonalData(range.from, range.to, initialStaff || null, staff !== null);

  return (
    <Page className="report-page">
      <PerformanceTabs key={`${initialStaff}|${range.from}|${range.to}`} staff={staff} initialStaff={initialStaff} canSet={me.role === "admin"}
        overview={<TelesalesPersonalView staff={staff} initialStaff={initialStaff} initialRange={range} initial={initial} />} />
    </Page>
  );
}
