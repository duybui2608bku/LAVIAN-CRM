import { AdsStatsView } from "@/components/marketing/ads-stats";
import { Page } from "@/components/layout/page";
import { openPage } from "@/lib/auth";

export default async function MarketingPage() {
  const profile = await openPage("/marketing");

  return (
    <Page>
      <AdsStatsView isAdmin={profile.role === "admin"} />
    </Page>
  );
}
