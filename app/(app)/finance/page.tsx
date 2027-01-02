import { CashBookView } from "@/components/finance/cash-book-view";
import { Page } from "@/components/layout/page";
import { openPage } from "@/lib/auth";

export default async function FinancePage() {
  await openPage("/finance");

  return (
    <Page className="report-page">
      <CashBookView />
    </Page>
  );
}
