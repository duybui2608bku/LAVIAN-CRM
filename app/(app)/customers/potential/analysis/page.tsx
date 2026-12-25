import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import type { StaffRef } from "@/components/common/user-avatar";
import { PotentialCheckView } from "@/components/customers/potential-check-view";
import { PotentialTabs } from "@/components/customers/potential-tabs";
import { Page, PageHeader } from "@/components/layout/page";
import { openPage } from "@/lib/auth";
import { FOLLOW_UP_STAGES } from "@/lib/customer-options";
import type { PotentialRow } from "@/lib/potential-check";
import { fetchAll, must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

// Lý do khách Tiềm năng / Cân nhắc chưa đặt lịch, AI đọc từ tin nhắn SMAX (openspec potential-reason-check).
export default async function PotentialAnalysisPage() {
  const profile = await openPage("/customers/potential/analysis");
  if (!profile.permissions.includes("telesales.view")) redirect("/");
  const db = await createClient();
  const [rows, staff, t] = await Promise.all([
    fetchAll<PotentialRow>((a, b) => db.from("customers")
      .select("id,full_name,phone,staff_id,follow_up_at,created_at,thread_link:thread->>link,check:potential_checks(verdict,reason_vi,reason_en,evidence,checked_at)")
      .in("stage", FOLLOW_UP_STAGES).is("deleted_at", null)
      .order("created_at", { ascending: false }).order("id").range(a, b)
      .overrideTypes<PotentialRow[], { merge: false }>()),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name").then(must),
    getTranslations("potential"),
  ]);
  return (
    <Page>
      <PageHeader title={t("title")} />
      <PotentialTabs active="analysis" />
      <PotentialCheckView rows={rows} staff={staff as StaffRef[]} />
    </Page>
  );
}
