import { getTranslations } from "next-intl/server";

import { SmaxReportView } from "@/components/customers/smax-report-view";
import { Page, PageHeader } from "@/components/layout/page";
import { openPage } from "@/lib/auth";

export default async function SmaxReportPage() {
  await openPage("/customers/smax-report");
  const t = await getTranslations("nav");

  return (
    <Page className="report-page">
      <PageHeader title={t("smaxReport")} />
      <SmaxReportView />
    </Page>
  );
}
