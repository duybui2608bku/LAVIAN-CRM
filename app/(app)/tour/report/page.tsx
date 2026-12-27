import { Page } from "@/components/layout/page";
import { MasterReportView } from "@/components/reports/master-report-view";
import { openPage } from "@/lib/auth";

// Nằm dưới /tour để chặn theo tour.view (Master Leader không có reports.view); menu vẫn ở nhóm Báo cáo.
export default async function MasterReportPage() {
  await openPage("/tour/report");

  return (
    <Page className="report-page">
      <MasterReportView />
    </Page>
  );
}
