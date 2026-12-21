import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { BookingCheckView } from "@/components/customers/booking-check-view";
import { Page, PageHeader } from "@/components/layout/page";
import { getCurrentProfile } from "@/lib/auth";

export default async function BookingCheckPage() {
  const profile = await getCurrentProfile();
  if (!profile?.permissions.includes("telesales.view")) redirect("/");
  const t = await getTranslations("nav");
  return (
    <Page>
      <PageHeader title={t("bookingCheck")} />
      <BookingCheckView />
    </Page>
  );
}
