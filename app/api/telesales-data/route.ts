import { requirePermission } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { rangeError } from "@/lib/reports";
import { staffData, type StaffSmax } from "@/lib/smax-inbox";
import { fetchInboxReport } from "@/lib/smax-threads";

export const maxDuration = 60; // kỳ dài phải đọc nhiều hội thoại SMAX

const MAX_DAYS = 92;

export type TelesalesDataResponse = { data?: Record<string, StaffSmax>; error?: string };

/**
 * Khách mới và khách cũ (Follow-up) theo tag tên nhân viên SMAX, `?from=&to=`.
 * Route Handler chứ không phải server action: chạy song song, không bắt báo cáo chờ SMAX.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    await requirePermission("telesales.view");
    const params = new URL(request.url).searchParams;
    const [from, to] = [params.get("from") ?? "", params.get("to") ?? ""];
    const badRange = rangeError(from, to, MAX_DAYS);
    if (badRange) return Response.json({ error: await te(...badRange) } satisfies TelesalesDataResponse, { status: 400 });
    return Response.json({ data: staffData(await fetchInboxReport(from, to)) } satisfies TelesalesDataResponse);
  } catch (error) {
    const e = normalizeError(error);
    return Response.json({ error: e.message } satisfies TelesalesDataResponse, { status: e.status ?? 500 });
  }
}
