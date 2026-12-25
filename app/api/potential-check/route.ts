import { z } from "zod";

import { requirePermission } from "@/lib/auth";
import { BATCH } from "@/lib/booking-check";
import { CHECK_MODEL } from "@/lib/booking-check-server";
import { FOLLOW_UP_STAGES } from "@/lib/customer-options";
import { AppError, normalizeError } from "@/lib/errors";
import type { PotentialCheck } from "@/lib/potential-check";
import { judgePotentials } from "@/lib/potential-check-server";
import { createClient } from "@/lib/supabase/server";
import { must } from "@/lib/supabase/fetch-all";

export const maxDuration = 60; // AI có lúc trả lời tới 40 giây

type Row = { id: string; created_at: string; phone: string; link: string | null };
export type PotentialCheckResponse = { checks?: (PotentialCheck & { customer_id: string })[]; error?: string };

/** AI tìm lý do chưa đặt lịch của tối đa BATCH khách rồi lưu. `error` kèm `checks`: có khách trong lô chưa phân tích được. */
export async function POST(request: Request): Promise<Response> {
  try {
    const profile = await requirePermission("telesales.view");
    const { ids } = z.object({ ids: z.array(z.uuid()).min(1).max(BATCH) }).parse(await request.json().catch(() => null));
    const db = await createClient();
    const rows = must(await db.from("customers").select("id,created_at,phone,link:thread->>link")
      .in("id", ids).in("stage", FOLLOW_UP_STAGES).is("deleted_at", null)
      .overrideTypes<Row[], { merge: false }>());
    const answers = await judgePotentials(rows);
    const now = new Date().toISOString();
    const saves = rows.flatMap((c, i) => {
      const answer = answers[i];
      return answer instanceof AppError ? [] : [{ customer_id: c.id, ...answer, model: CHECK_MODEL, checked_by: profile.id, checked_at: now }];
    });
    const checks = saves.length ? must(await db.from("potential_checks").upsert(saves)
      .select("customer_id,verdict,reason_vi,reason_en,evidence,checked_at")) : [];
    const error = answers.find((a) => a instanceof AppError)?.message;
    return Response.json({ checks, error } as PotentialCheckResponse);
  } catch (error) {
    const e = normalizeError(error);
    return Response.json({ error: e.message } satisfies PotentialCheckResponse, { status: e.status ?? 500 });
  }
}
