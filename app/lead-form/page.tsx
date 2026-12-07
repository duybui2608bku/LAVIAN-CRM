import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { LeadForm } from "@/components/lead-form/lead-form";
import { ServiceGroupsProvider } from "@/components/common/service-groups";
import { getServiceGroups } from "@/lib/service-groups";
import { CUSTOMER_OPTIONS } from "@/lib/customer-options";

// Trang nhúng iframe SMAX hoặc mở trực tiếp. HTML công khai, nhưng form bắt buộc đăng nhập phía client
// (phiên localStorage — iframe khác site không có cookie CRM) và mọi server action tự xác thực token.
// Ngôn ngữ theo ?lang=en|vi|id, mặc định tiếng Anh (proxy.ts) + giao diện sáng (forcedTheme ở app/providers.tsx).

export async function generateMetadata() {
  const t = await getTranslations("leadForm");
  return { title: t("title") };
}

export default async function LeadFormPage() {
  // Request không có cookie (iframe) → nhóm dịch vụ đọc bằng admin client, cache 10 phút (lib/service-groups.ts).
  const groups = await getServiceGroups().catch(() => []);

  return (
    // Cao đúng 1 màn hình, không cuộn trang: form tự thu nhỏ vừa chiều cao (FitToHeight trong LeadForm).
    <main className="flex h-svh justify-center overflow-hidden p-3">
      <div className="flex w-full max-w-lg min-h-0 flex-col">
        {/* useSearchParams trong LeadForm cần Suspense boundary */}
        <Suspense>
          <ServiceGroupsProvider groups={groups}>
            <LeadForm stages={CUSTOMER_OPTIONS.filter((o) => o.kind === "stage")} />
          </ServiceGroupsProvider>
        </Suspense>
      </div>
    </main>
  );
}
