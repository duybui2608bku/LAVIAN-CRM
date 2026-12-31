import { normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { rangeError } from "@/lib/reports";
import { staffAlias, type ChannelCounts, type ReplyStats, type SmaxDays } from "@/lib/smax-inbox";
import { fetchInboxReport, fetchReplyStats } from "@/lib/smax-threads";
import { must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { personalStaffId } from "@/lib/telesales-personal-server";

export const maxDuration = 60; // kỳ dài phải đọc nhiều hội thoại SMAX

const MAX_DAYS = 92;

/** `data` null mà không có `error` = tên không có tag nhân viên trên SMAX. */
export type TelesalesChannelsResponse = { data: ChannelCounts | null; reply?: ReplyStats; days?: SmaxDays; error?: string };

/** Khách mới SMAX theo kênh, trạng thái và thời gian trả lời của 1 Telesales (bỏ trống `staff` = cả đội), `?from=&to=&staff=`. Route Handler: chạy song song với báo cáo. */
export async function GET(request: Request): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const staffId = await personalStaffId(params.get("staff"));
    const [from, to] = [params.get("from") ?? "", params.get("to") ?? ""];
    const badRange = rangeError(from, to, MAX_DAYS);
    if (badRange) return Response.json({ data: null, error: await te(...badRange) } satisfies TelesalesChannelsResponse, { status: 400 });
    let alias: string | undefined;
    if (staffId) {
      const db = await createClient();
      const person = must(await db.from("profiles").select("user_name").eq("id", staffId).maybeSingle()) as { user_name: string } | null;
      alias = staffAlias(person?.user_name ?? "");
      if (!alias) return Response.json({ data: null } satisfies TelesalesChannelsResponse);
    }
    const [report, reply] = await Promise.all([fetchInboxReport(from, to), fetchReplyStats(from, to, alias)]);
    const person = alias ? report.staff.find((s) => s.alias === alias) : { counts: report.total, days: report.days };
    return Response.json({ data: person?.counts ?? null, days: person?.days, reply } satisfies TelesalesChannelsResponse);
  } catch (error) {
    const e = normalizeError(error);
    return Response.json({ data: null, error: e.message } satisfies TelesalesChannelsResponse, { status: e.status ?? 500 });
  }
}
