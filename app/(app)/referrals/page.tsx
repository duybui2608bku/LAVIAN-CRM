import type { StaffRef } from "@/components/common/user-avatar";
import { ReferralsView } from "@/components/referrals/referrals-view";
import { getCurrentProfile } from "@/lib/auth";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { PAYOUT_FIELDS, REFERRER_FIELDS, type ReferralPayout, type ReferredCustomer, type Referrer } from "@/types/referral";
import { te } from "@/lib/errors/translate";

// Người giới thiệu (openspec `referral-commission`): hoa hồng 5% tiền thực thu mọi thẻ của khách được giới thiệu,
// cộng dồn toàn thời gian − đã chi. Proxy chặn route theo `referrals.view`.
export default async function ReferralsPage() {
  const [profile, db] = await Promise.all([getCurrentProfile(), createClient()]);
  if (!profile) throw new Error(await te("login"));
  const [referrers, customers, payouts, staff] = await Promise.all([
    fetchAll<Referrer>((a, b) => db.from("referrers").select(REFERRER_FIELDS).order("full_name").order("id").range(a, b)),
    // RPC security definer: người xem hoa hồng không cần quyền thẻ.
    fetchAll<ReferredCustomer>((a, b) => db.rpc("referral_collected").order("customer_id").range(a, b)),
    fetchAll<ReferralPayout>((a, b) => db.from("referral_payouts").select(PAYOUT_FIELDS)
      .order("paid_at", { ascending: false }).order("id").range(a, b)),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  if (staff.error) throw new Error(staff.error.message);

  return <ReferralsView referrers={referrers} customers={customers} payouts={payouts}
    staff={(staff.data ?? []) as StaffRef[]} isAdmin={profile.role === "admin"} />;
}
