import { Page } from "@/components/layout/page";
import { TelesalesReportView } from "@/components/reports/telesales-report-view";
import { openPage } from "@/lib/auth";

export default async function TelesalesReportPage() {
  await openPage("/reports/telesales");

  return (
    <Page className="report-page">
      <TelesalesReportView />
    </Page>
  );
}
