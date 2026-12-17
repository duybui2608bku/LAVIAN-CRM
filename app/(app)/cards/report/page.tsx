import { redirect } from "next/navigation";

import type { StaffRef } from "@/components/common/user-avatar";
import { Page } from "@/components/layout/page";
import { SalesReportView } from "@/components/reports/sales-report-view";
import { getCurrentProfile } from "@/lib/auth";
import { salesReportScope } from "@/lib/permissions";
import { must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

// Nằm dưới /cards để proxy chặn theo cards.view (Sales không có reports.view); menu vẫn ở nhóm Báo cáo.
export default async function SalesReportPage() {
  const profile = await getCurrentProfile();
  const scope = salesReportScope(profile);
  if (!scope || !profile?.permissions.includes("cards.view")) redirect("/");
  const db = await createClient();
  const staff = must(await db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"));

  return (
    <Page>
      <SalesReportView team={scope === "team"} staff={staff as StaffRef[]} />
    </Page>
  );
}
