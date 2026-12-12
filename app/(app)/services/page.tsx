import { must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { ServicesManager } from "@/components/services/services-manager";
import type { Service } from "@/types/service";

// Mọi user đăng nhập đều xem + sửa (RLS services_write cho authenticated).
export default async function ServicesPage() {
  const supabase = await createClient();
  const services = must(await supabase.from("services").select("*").order("group_id").order("sort_order")) as Service[];

  return <ServicesManager services={services} />;
}
