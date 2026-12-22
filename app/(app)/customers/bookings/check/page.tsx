import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { BookingTabs } from "@/components/appointments/booking-tabs";
import { BookingCheckView } from "@/components/customers/booking-check-view";
import { Page, PageHeader } from "@/components/layout/page";
import { openPage } from "@/lib/auth";

export default async function BookingCheckPage() {
  const profile = await openPage("/customers/bookings/check");
  if (!profile.permissions.includes("telesales.view")) redirect("/");
  const t = await getTranslations("bookings");
  return (
    <Page>
      <PageHeader title={t("title")} />
      <BookingTabs active="check" />
      <BookingCheckView />
    </Page>
  );
}
