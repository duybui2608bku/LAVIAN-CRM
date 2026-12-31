import { requirePermission } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { fetchFbAds } from "@/lib/marketing";
import { rangeError } from "@/lib/reports";

const MAX_DAYS = 92;

export type AdMessagesResponse = { messages?: number; error?: string };

/** Tin nhắn mới của cả đội = tin nhắn từ quảng cáo Facebook, `?from=&to=`. Facebook không chia theo nhân viên nên từng người vẫn lấy ở SMAX. */
export async function GET(request: Request): Promise<Response> {
  try {
    await requirePermission("telesales.view");
    const params = new URL(request.url).searchParams;
    const [from, to] = [params.get("from") ?? "", params.get("to") ?? ""];
    const badRange = rangeError(from, to, MAX_DAYS);
    if (badRange) return Response.json({ error: await te(...badRange) } satisfies AdMessagesResponse, { status: 400 });
    return Response.json({ messages: (await fetchFbAds(from, to)).messages } satisfies AdMessagesResponse);
  } catch (error) {
    const e = normalizeError(error);
    return Response.json({ error: e.message } satisfies AdMessagesResponse, { status: e.status ?? 500 });
  }
}
