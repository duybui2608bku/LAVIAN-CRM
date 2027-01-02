import { ExpensesView } from "@/components/finance/expenses-view";
import { Page } from "@/components/layout/page";
import { openPage } from "@/lib/auth";

export default async function ExpensesPage() {
  await openPage("/finance/expenses");

  return (
    <Page className="report-page">
      <ExpensesView />
    </Page>
  );
}
