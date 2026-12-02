import "server-only";

import { createClient } from "@supabase/supabase-js";

// SERVER-ONLY. Dùng secret key (service_role) → BYPASS RLS.
// TUYỆT ĐỐI không import file này ở Client Component. Chỉ gọi trong Server Action
// đã kiểm tra quyền người gọi (requireAdmin / requirePermission ở lib/auth.ts) — vd addCardItems
// tính lại lộ trình dự kiến của thẻ sau khi Master (tour.upsell) bán thêm DV.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
