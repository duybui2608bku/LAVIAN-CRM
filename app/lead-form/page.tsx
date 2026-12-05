import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { LeadForm } from "@/components/lead-form/lead-form";
import { ServiceGroupsProvider } from "@/components/common/service-groups";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUploadToken } from "@/lib/upload-token";
import { CUSTOMER_OPTIONS } from "@/lib/customer-options";
import { TELESALES_DEPARTMENTS } from "@/types/user";

// Trang public (không cần đăng nhập) — nhúng iframe vào SMAX hoặc mở trực tiếp.
// Ngôn ngữ theo ?lang=en|vi|id, mặc định tiếng Anh (proxy.ts) + giao diện sáng (forcedTheme ở app/providers.tsx).

export async function generateMetadata() {
  const t = await getTranslations("leadForm");
  return { title: t("title") };
}

export default async function LeadFormPage() {
  // Trang anonymous nên đọc profiles/enum_options bằng admin client
  // (RLS chỉ cho authenticated).
  const admin = createAdminClient();
  const [{ data: staff }, { data: groups }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, user_name, avatar_url, department")
      .eq("status", "active")
      .in("department", TELESALES_DEPARTMENTS)
      .neq("user_name", "")
      .order("user_name"),
    admin.from("service_groups").select("id, name, sort_order, is_active").order("sort_order"),
  ]);

  return (
    // Cao đúng 1 màn hình, không cuộn trang: form tự thu nhỏ vừa chiều cao (FitToHeight trong LeadForm).
    <main className="flex h-svh justify-center overflow-hidden p-3">
      <div className="flex w-full max-w-lg min-h-0 flex-col">
        {/* useSearchParams trong LeadForm cần Suspense boundary */}
        <Suspense>
          <ServiceGroupsProvider groups={groups ?? []}>
            <LeadForm
              staff={staff ?? []}
              stages={CUSTOMER_OPTIONS.filter((o) => o.kind === "stage")}
              uploadToken={createUploadToken(process.env.SUPABASE_SECRET_KEY!)}
            />
          </ServiceGroupsProvider>
        </Suspense>
      </div>
    </main>
  );
}
