import { cookies } from "next/headers";

import { AppShell } from "@/components/layout/app-shell";
import { ServiceGroupsProvider } from "@/components/common/service-groups";
import { getCurrentProfile } from "@/lib/auth";
import { getServiceGroups } from "@/lib/service-groups";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Giữ trạng thái thu gọn sidebar qua lần tải lại (chống nhấp nháy SSR).
  const cookieStore = await cookies();
  const collapsed = cookieStore.get("sidebar_state")?.value === "false";

  // Proxy đã đảm bảo đã đăng nhập; lấy hồ sơ để hiện tên + link admin.
  const [profile, groups] = await Promise.all([
    getCurrentProfile(),
    getServiceGroups().catch(() => []), // cache 10 phút (lib/service-groups.ts)
  ]);

  return (
    <AppShell
      defaultCollapsed={collapsed}
      isAdmin={profile?.role === "admin"}
      permissions={profile?.permissions ?? []}
      userId={profile?.id ?? null}
      userName={profile?.user_name || profile?.email}
      avatarUrl={profile?.avatar_url}
    >
      <ServiceGroupsProvider groups={groups}>{children}</ServiceGroupsProvider>
    </AppShell>
  );
}
