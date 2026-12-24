import { askSchema, type AssistantTurn } from "@/lib/assistant";
import { askAssistant, clearTurns, recentTurns } from "@/lib/assistant-server";
import { requireActive, type CurrentProfile } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";

export const maxDuration = 60;

export type AssistantResponse = { turns?: AssistantTurn[]; error?: string };

async function handle(run: (profile: CurrentProfile) => Promise<AssistantTurn[]>): Promise<Response> {
  try {
    return Response.json({ turns: await run(await requireActive()) } satisfies AssistantResponse);
  } catch (error) {
    const e = normalizeError(error);
    return Response.json({ error: e.message } satisfies AssistantResponse, { status: e.status ?? 500 });
  }
}

/** Hội thoại gần nhất của mình. */
export const GET = () => handle(recentTurns);

/** Hỏi trợ lý. Route Handler chứ không phải server action: chờ AI vài giây không được chặn thao tác khác của trang. */
export const POST = (request: Request) =>
  handle(async (profile) => [await askAssistant(profile, askSchema.parse(await request.json().catch(() => null)).question)]);

/** Xoá hội thoại khỏi khung chat của mình. */
export const DELETE = () => handle(async (profile) => {
  await clearTurns(profile.id);
  return [];
});
