import { openPage } from "@/lib/auth";
import { must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { ServicesManager } from "@/components/services/services-manager";
import type { Service } from "@/types/service";

// Xem theo services.view (openPage), sửa theo services.edit (action + RLS).
export default async function ServicesPage() {
  const supabase = await createClient();
  const [rows] = await Promise.all([
    supabase.from("services").select("*").order("group_id").order("sort_order"),
    openPage("/services"),
  ]);
  const services = must(rows) as Service[];

  return <ServicesManager services={services} />;
}
