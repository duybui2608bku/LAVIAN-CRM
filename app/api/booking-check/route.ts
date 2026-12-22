import { z } from "zod";

import { requirePermission } from "@/lib/auth";
import { CHECK_MODEL, judgeBookings } from "@/lib/booking-check-server";
import { BATCH, type BookingCheck } from "@/lib/booking-check";
import { AppError, normalizeError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { must } from "@/lib/supabase/fetch-all";

export const maxDuration = 60; // AI miễn phí có lúc trả lời tới 40 giây

type Row = { id: string; created_at: string; scheduled_at: string; customer: { link: string | null; phone: string } };
export type CheckResponse = { checks?: (BookingCheck & { appointment_id: string })[]; error?: string };

/**
 * AI kiểm tra tối đa BATCH lịch hẹn rồi lưu. `error` kèm `checks`: có lịch trong lô chưa kiểm tra được.
 * Route Handler chứ không phải server action: trình duyệt gọi nhiều lô cùng lúc, server action thì chạy lần lượt.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const profile = await requirePermission("telesales.view");
    const { ids } = z.object({ ids: z.array(z.uuid()).min(1).max(BATCH) }).parse(await request.json().catch(() => null));
    const db = await createClient();
    const rows = must(await db.from("clinic_appointments")
      .select("id,created_at,scheduled_at,customer:customers!inner(phone,link:thread->>link)")
      .in("id", ids).is("deleted_at", null)
      .overrideTypes<Row[], { merge: false }>());
    const answers = await judgeBookings(rows.map((a) => ({ created_at: a.created_at, scheduled_at: a.scheduled_at, ...a.customer })));
    const now = new Date().toISOString();
    // Chỉ ghi cột của AI: kết luận của leader (review) giữ nguyên.
    const saves = rows.flatMap((a, i) => {
      const answer = answers[i];
      return answer instanceof AppError ? [] : [{
        appointment_id: a.id, ...answer, checked_for: a.scheduled_at, model: CHECK_MODEL, checked_by: profile.id, checked_at: now,
      }];
    });
    const checks = saves.length ? must(await db.from("booking_checks").upsert(saves)
      .select("appointment_id,verdict,reason_vi,reason_en,evidence,checked_for,checked_at,review")) : [];
    const error = answers.find((a) => a instanceof AppError)?.message;
    return Response.json({ checks, error } as CheckResponse);
  } catch (error) {
    const e = normalizeError(error);
    return Response.json({ error: e.message } satisfies CheckResponse, { status: e.status ?? 500 });
  }
}
