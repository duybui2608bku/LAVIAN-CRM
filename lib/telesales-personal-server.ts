import "server-only";

import { requirePermission } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { reportStaffId, telesalesReportScope } from "@/lib/permissions";

/** Kiểm quyền rồi trả id người được tính số (null = cả đội). Mọi lượt đọc của /customers/performance phải đi qua đây. */
export async function personalStaffId(asked: string | null): Promise<string | null> {
  const me = await requirePermission("customers.view");
  const scope = telesalesReportScope(me);
  if (!scope) throw new AppError(await te("forbidden"), { code: "FORBIDDEN", status: 403 });
  return reportStaffId(scope, me.id, asked);
}
