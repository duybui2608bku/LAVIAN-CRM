import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { ServiceGroupsProvider } from "@/components/common/service-groups";
import { canAskData } from "@/lib/assistant";
import { getCurrentProfile } from "@/lib/auth";
import { getMoney } from "@/lib/exchange-rate";
import { visibleMenu } from "@/lib/menu";
import { getServiceGroups } from "@/lib/service-groups";
import { showSheetData } from "@/lib/sheet-data-server";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Giữ trạng thái thu gọn sidebar qua lần tải lại (chống nhấp nháy SSR).
  const cookieStore = await cookies();
  const collapsed = cookieStore.get("sidebar_state")?.value === "false";
  const showSheet = await showSheetData();

  // Proxy đã đảm bảo đã đăng nhập; lấy hồ sơ để hiện tên + menu. Quyền mở trang kiểm ở từng trang (openPage).
  const [profile, groups, money] = await Promise.all([
    getCurrentProfile(),
    getServiceGroups().catch(() => []), // cache 10 phút (lib/service-groups.ts)
    getMoney(), // tỷ giá cache 6 giờ (lib/exchange-rate.ts)
  ]);
  if (profile?.status !== "active") redirect("/banned"); // không dựng khung app cho tài khoản bị khoá

  return (
    <AppShell
      defaultCollapsed={collapsed}
      showSheet={showSheet}
      money={money}
      menu={visibleMenu(profile)}
      permissions={profile.permissions}
      userId={profile.id}
      userName={profile.user_name || profile.email}
      avatarUrl={profile.avatar_url}
      askData={canAskData(profile)}
    >
      <ServiceGroupsProvider groups={groups}>{children}</ServiceGroupsProvider>
    </AppShell>
  );
}
