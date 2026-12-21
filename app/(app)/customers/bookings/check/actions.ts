"use server";

import { z } from "zod";

import type { StaffRef } from "@/components/common/user-avatar";
import { requirePermission } from "@/lib/auth";
import type { CheckRow, Review } from "@/lib/booking-check";
import { normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { supaRange } from "@/lib/marketing";
import { rangeError } from "@/lib/reports";
import { crmOnly } from "@/lib/sheet-data";
import { fetchAll, must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

const MAX_DAYS = 92;

export type DateField = "scheduled_at" | "created_at";
export type BookingCheckData = { rows: CheckRow[]; staff: StaffRef[] };

/**
 * Lịch theo NGÀY HẸN (`scheduled_at`: khách đến hôm nay có ổn không, giờ hẹn tăng dần) hoặc NGÀY TẠO
 * (`created_at`: Telesales hôm nay có tạo lịch ảo không, mới tạo trước), giờ UTC+7, kèm kết quả kiểm tra.
 */
export async function getBookingChecks(by: DateField, from: string, to: string): Promise<{ data?: BookingCheckData; error?: string }> {
  try {
    await requirePermission("telesales.view");
    z.enum(["scheduled_at", "created_at"]).parse(by);
    const bad = rangeError(from, to, MAX_DAYS);
    if (bad) return { error: await te(...bad) };
    const db = await createClient();
    const range = supaRange(from, to);
    const [rows, staff] = await Promise.all([
      fetchAll<CheckRow>((a, b) => crmOnly(db.from("clinic_appointments").select(`id,created_at,scheduled_at,visit_status,booking_confirm,staff_id,
          customer:customers!inner(id,full_name,phone,deposit_amount,thread_link:thread->>link),
          check:booking_checks(verdict,reason_vi,reason_en,evidence,checked_for,checked_at,review)`)
        .is("deleted_at", null).is("customer.deleted_at", null)
        .gte(by, range.start).lt(by, range.end))
        .order(by, { ascending: by === "scheduled_at" }).order("id").range(a, b)
        .overrideTypes<CheckRow[], { merge: false }>()),
      db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name").then(must),
    ]);
    return { data: { rows, staff } };
  } catch (error) {
    return { error: normalizeError(error).message };
  }
}

/** Leader kết luận Thật / Ảo (null = bỏ kết luận). Không đổi trạng thái lịch, không đụng kết quả AI. */
export async function reviewBooking(id: string, review: Review | null): Promise<{ error?: string }> {
  try {
    const profile = await requirePermission("telesales.view");
    z.uuid().parse(id);
    z.enum(["real", "fake"]).nullable().parse(review);
    const db = await createClient();
    must(await db.from("booking_checks").upsert({
      appointment_id: id, review, reviewed_by: review && profile.id, reviewed_at: review && new Date().toISOString(),
    }).select("appointment_id").single());
    return {};
  } catch (error) {
    return { error: normalizeError(error).message };
  }
}
