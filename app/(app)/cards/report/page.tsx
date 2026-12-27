import { redirect } from "next/navigation";

import { Page } from "@/components/layout/page";
import { SalesReportView } from "@/components/reports/sales-report-view";
import { openPage } from "@/lib/auth";
import { salesReportScope } from "@/lib/permissions";

// Nằm dưới /cards để chặn theo cards.view (Sales không có reports.view); menu vẫn ở nhóm Báo cáo.
export default async function SalesReportPage() {
  const profile = await openPage("/cards/report");
  const scope = salesReportScope(profile);
  if (!scope) redirect("/");

  return (
    <Page className="report-page">
      <SalesReportView team={scope === "team"} />
    </Page>
  );
}
