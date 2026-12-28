import "server-only";

import { unstable_cache } from "next/cache";

import { publicName, type RatingStaff } from "@/lib/ratings";
import { createAdminClient } from "@/lib/supabase/admin";
import { SALES_DEPARTMENTS, TECHNICIAN_DEPARTMENTS } from "@/types/user";

/**
 * Sales + Master đang hoạt động cho /review. Admin client vì khách không đăng nhập: chỉ trả tên, ảnh, id.
 * Cache 5 phút (link công khai, ai cũng mở được); lỗi → ném để không cache danh sách rỗng.
 */
export const getRatingStaff = unstable_cache(
  async (): Promise<{ sales: RatingStaff[]; master: RatingStaff[] }> => {
    const { data, error } = await createAdminClient()
      .from("profiles").select("id, user_name, avatar_url, department")
      .eq("status", "active").in("department", [...SALES_DEPARTMENTS, ...TECHNICIAN_DEPARTMENTS]).order("user_name");
    if (error) throw new Error(error.message);
    const pick = (depts: readonly string[]) => data
      .filter((p) => depts.includes(p.department))
      .map((p) => ({ id: p.id, name: publicName(p.user_name), avatar_url: p.avatar_url }));
    return { sales: pick(SALES_DEPARTMENTS), master: pick(TECHNICIAN_DEPARTMENTS) };
  },
  ["rating-staff"],
  { revalidate: 300 },
);
