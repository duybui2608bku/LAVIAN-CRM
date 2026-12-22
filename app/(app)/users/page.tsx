import { must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { openPage } from "@/lib/auth";
import { UsersManager } from "@/components/users/users-manager";
import type { Profile } from "@/types/user";

// openPage chặn người không phải quản trị viên; trang đọc toàn bộ profiles qua RLS admin.
export default async function UsersPage() {
  const me = await openPage("/users");
  const supabase = await createClient();
  const profiles = must(await supabase.from("profiles").select("*").order("created_at", { ascending: false })) as Profile[];

  return (
    <UsersManager
      profiles={profiles}
      currentUserId={me.id}
    />
  );
}
