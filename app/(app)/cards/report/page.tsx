import { redirect } from "next/navigation";

import { Page } from "@/components/layout/page";
import { SalesReportView } from "@/components/reports/sales-report-view";
import { getCurrentProfile } from "@/lib/auth";
import { salesReportScope } from "@/lib/permissions";

// Nằm dưới /cards để proxy chặn theo cards.view (Sales không có reports.view); menu vẫn ở nhóm Báo cáo.
export default async function SalesReportPage() {
  const profile = await getCurrentProfile();
  const scope = salesReportScope(profile);
  if (!scope || !profile?.permissions.includes("cards.view")) redirect("/");

  return (
    <Page>
      <SalesReportView team={scope === "team"} />
    </Page>
  );
}
