import { must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { UsersManager } from "@/components/users/users-manager";
import type { Profile } from "@/types/user";

// Proxy đã chặn non-admin vào /users; trang đọc toàn bộ profiles qua RLS admin.
export default async function UsersPage() {
  const me = await getCurrentProfile();
  const supabase = await createClient();
  const profiles = must(await supabase.from("profiles").select("*").order("created_at", { ascending: false })) as Profile[];

  return (
    <UsersManager
      profiles={profiles}
      currentUserId={me?.id ?? ""}
    />
  );
}
