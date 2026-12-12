import "server-only";

import { createClient } from "@supabase/supabase-js";

// SERVER-ONLY. Dùng secret key (service_role) → BYPASS RLS.
// TUYỆT ĐỐI không import file này ở Client Component. Chỉ gọi trong Server Action
// đã kiểm tra quyền người gọi (requireAdmin / requirePermission ở lib/auth.ts) — vd addCardItems
// tính lại lộ trình dự kiến của thẻ sau khi Master (tour.upsell) bán thêm DV.
// `actorId` = người thao tác khi ghi khách (lead-form): DB không biết auth.uid() nên đọc header này cho nhật ký khách.
export function createAdminClient(actorId?: string) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false },
      ...(actorId ? { global: { headers: { "x-actor-id": actorId } } } : {}),
    },
  );
}
