import { Page } from "@/components/layout/page";
import { ReportsView } from "@/components/reports/reports-view";
import { openPage } from "@/lib/auth";

export default async function ReportsPage() {
  const me = await openPage("/reports");

  return (
    <Page className="report-page">
      <ReportsView canEditKpi={me.role === "admin"} />
    </Page>
  );
}
