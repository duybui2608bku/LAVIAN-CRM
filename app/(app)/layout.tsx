import { cookies } from "next/headers";

import { AppShell } from "@/components/layout/app-shell";
import { ServiceGroupsProvider } from "@/components/common/service-groups";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { NavDocument } from "@/types/document";
import type { ServiceGroup } from "@/types/service";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Giữ trạng thái thu gọn sidebar qua lần tải lại (chống nhấp nháy SSR).
  const cookieStore = await cookies();
  const collapsed = cookieStore.get("sidebar_state")?.value === "false";

  // Proxy đã đảm bảo đã đăng nhập; lấy hồ sơ để hiện tên + link admin.
  const supabase = await createClient();
  const [profile, groups, docs] = await Promise.all([
    getCurrentProfile(),
    supabase.from("service_groups").select("id, name, sort_order, is_active").order("sort_order"),
    // Menu Tài liệu → danh mục → bộ phận → tài liệu. RLS (can_view_document) chỉ trả tài liệu thuộc bộ phận của user.
    supabase.from("documents").select("id, title, category, departments").order("title"),
  ]);

  return (
    <AppShell
      defaultCollapsed={collapsed}
      isAdmin={profile?.role === "admin"}
      permissions={profile?.permissions ?? []}
      userId={profile?.id ?? null}
      userName={profile?.user_name || profile?.email}
      avatarUrl={profile?.avatar_url}
      documents={(docs.data ?? []) as NavDocument[]}
    >
      <ServiceGroupsProvider groups={(groups.data ?? []) as ServiceGroup[]}>{children}</ServiceGroupsProvider>
    </AppShell>
  );
}
