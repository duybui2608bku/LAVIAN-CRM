import "server-only";

import { unstable_cache } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import type { ServiceGroup } from "@/types/service";

/**
 * Nhóm dịch vụ (bảng nhỏ, không chứa dữ liệu nhạy cảm, app không có màn sửa — chỉ sửa bằng SQL) cho layout CRM + lead-form.
 * Cache 10 phút ở server: đỡ 1 lượt gọi DB mỗi lần mở trang. Sửa bằng SQL → tối đa 10 phút mới thấy.
 * Admin client vì lead-form (iframe) không có cookie đăng nhập; lỗi → ném để không cache mảng rỗng.
 */
export const getServiceGroups = unstable_cache(
  async (): Promise<ServiceGroup[]> => {
    const { data, error } = await createAdminClient()
      .from("service_groups").select("id, name, sort_order, is_active").order("sort_order");
    if (error) throw new Error(error.message);
    return data;
  },
  ["service-groups"],
  { revalidate: 600 },
);
