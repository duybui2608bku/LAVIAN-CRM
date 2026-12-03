"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { requireAnyPermission, requirePermission } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import type { Permission } from "@/lib/permissions";
import { appendNotes, newNote, removeNote, withoutNote } from "@/lib/notes";
import { tourKindDetail, type CardAudit } from "@/lib/cards";
import { cardIdOfTour, syncRoadmap } from "@/lib/roadmap-sync";
import { plannedDateError, TOUR_TIME, tourPatchSchema } from "@/lib/tours";
import type { NoteInput, TimelineNote } from "@/types/note";

type Result = { error?: string };

// Quyền bộ phận (tour.edit / tour.delete) mở thao tác; quản lý (xác nhận, gán KTV, sửa/xoá mọi tour) vẫn chỉ admin.
async function context(key: Permission) {
  const profile = await requirePermission(key);
  return { profile, isAdmin: profile.role === "admin", db: await createClient() };
}

async function run(action: (t: Awaited<ReturnType<typeof getTranslations<"tour">>>) => Promise<string | void>): Promise<Result> {
  const t = await getTranslations("tour");
  try {
    const error = await action(t);
    if (error) return { error };
    revalidatePath("/tour");
    revalidatePath("/cards"); // lộ trình trong drawer thẻ
    return {};
  } catch (error) {
    // 42501 = trigger tours_protect_confirmation (tour đã xác nhận).
    const code = error && typeof error === "object" && "code" in error ? error.code : null;
    const message = normalizeError(error).message;
    // card_cancelled = trigger tours_card_guard (nhận / gán Master cho tour của thẻ đã huỷ / hoàn).
    // tour_master_locked = trigger tours_staff_guard (đổi Master / sửa tour người khác) — cũng 42501 nên xét trước.
    if (message.includes("tour_master_locked")) return { error: t("forbidden") };
    return { error: code === "42501" ? t("locked") : message.includes("card_cancelled") ? t("cardClosed") : message };
  }
}

/** KTV nhận tour — chỉ thành công khi tour còn trống (2 người bấm cùng lúc thì 1 người thắng). */
export async function claimTour(id: string) {
  return run(async (t) => {
    z.uuid().parse(id);
    const { profile, db } = await context("tour.edit");
    if (profile.department !== "technician") return t("onlyTechnician");
    const { data, error } = await db.from("tours")
      .update({ technician_id: profile.id })
      .eq("id", id).is("technician_id", null).is("deleted_at", null).eq("planned", false).select("id");
    if (error) throw error;
    if (!data.length) return t("alreadyClaimed");
  });
}

/** KTV trả lại tour mình đã nhận (khi chưa xác nhận). */
export async function releaseTour(id: string) {
  return run(async (t) => {
    z.uuid().parse(id);
    const { profile, db } = await context("tour.edit");
    const { data, error } = await db.from("tours").update({ technician_id: null })
      .eq("id", id).eq("technician_id", profile.id).is("confirmed_at", null).is("deleted_at", null).select("id");
    if (error) throw error;
    if (!data.length) return t("forbidden");
  });
}

/**
 * Sửa tour. Admin: mọi trường, mọi lúc. Người khác: chỉ tour chưa xác nhận, không gán KTV;
 * KTV chỉ sửa tour của chính mình.
 */
export async function updateTour(id: string, input: z.input<typeof tourPatchSchema>) {
  return run(async (t) => {
    z.uuid().parse(id);
    const { kind, ...patch } = tourPatchSchema.parse(input);
    const { profile, isAdmin, db } = await context("tour.edit");
    const data: Record<string, unknown> = { ...patch };
    // Loại tour → service_detail + số lần theo các tour khác cùng dòng DV thẻ (tour cũ không thẻ: lần 1).
    if (kind) {
      const { data: tour, error } = await db.from("tours").select("card_item_id,tour_date").eq("id", id).single();
      if (error) throw error;
      const others = tour.card_item_id ? await db.from("tours").select("tour_date,service_detail")
        .eq("card_item_id", tour.card_item_id).is("deleted_at", null).eq("planned", false).neq("id", id) : { data: [], error: null };
      if (others.error) throw others.error;
      Object.assign(data, tourKindDetail(kind, patch.tour_date ?? tour.tour_date, others.data ?? []));
    }
    if (patch.technician_id !== undefined) {
      if (!isAdmin) return t("forbidden");
      if (patch.technician_id) {
        const { error } = await db.from("profiles").select("id").eq("id", patch.technician_id)
          .eq("status", "active").eq("department", "technician").single();
        if (error) throw error;
      }
    }
    // Tour dự kiến do hệ thống tính → chỉ Chốt lịch (confirmPlannedTour), không sửa tay.
    let query = db.from("tours").update(data).eq("id", id).is("deleted_at", null).eq("planned", false);
    if (!isAdmin) {
      query = query.is("confirmed_at", null);
      if (profile.department === "technician") query = query.eq("technician_id", profile.id);
    }
    const { data: rows, error } = await query.select("id");
    if (error) throw error;
    if (!rows.length) return t("forbidden");
    if (patch.tour_date || kind) await syncCardOf(db, id);
  });
}

/** Tour thẻ đổi ngày / Loại / bị xoá → tính lại tour dự kiến của thẻ. */
async function syncCardOf(db: Awaited<ReturnType<typeof createClient>>, tourId: string) {
  const cardId = await cardIdOfTour(db, tourId);
  if (cardId) await syncRoadmap(db, cardId);
}

/** Sửa ngày tour dự kiến (chưa chốt với khách): giữ cố định ngày đó (`date_pinned`), các tour dự kiến sau dời theo. */
export async function setPlannedTourDate(id: string, date: string) {
  return run(async (t) => {
    z.uuid().parse(id);
    const day = z.iso.date().parse(date);
    await requireAnyPermission("tour.edit", "cards.edit");
    const db = await createClient();
    // Giữ thứ tự bước: ngày ghim nằm giữa bước trước và bước đã ghim kế sau, không vào quá khứ.
    const { data: self, error: selfErr } = await db.from("tours").select("card_item_id").eq("id", id).single();
    if (selfErr) throw selfErr;
    if (self.card_item_id) {
      const { data: siblings, error: sibErr } = await db.from("tours").select("id,tour_date,planned,date_pinned")
        .eq("card_item_id", self.card_item_id).is("deleted_at", null);
      if (sibErr) throw sibErr;
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
      const bad = plannedDateError(id, day, today, siblings);
      if (bad) return t(bad.key, { date: bad.date ? bad.date.split("-").reverse().join("/") : "" });
    }
    const { data, error } = await db.from("tours").update({ tour_date: day, date_pinned: true })
      .eq("id", id).eq("planned", true).is("deleted_at", null).select("id");
    if (error) throw error;
    if (!data.length) return t("forbidden");
    const cardId = await cardIdOfTour(db, id);
    if (cardId) await syncRoadmap(db, cardId);
  });
}

/**
 * Chốt lịch tour dự kiến (CSKH / Sales gọi khách xong): thành tour thật ngày `date` (+ giờ `time` nếu có), vào Chờ nhận; tour dự kiến sau dời theo.
 * Chỉ tour dự kiến sớm nhất của thẻ — không nhảy bước.
 */
export async function confirmPlannedTour(id: string, date: string, time: string | null = null) {
  return run(async (t) => {
    z.uuid().parse(id);
    const day = z.iso.date().parse(date);
    const at = TOUR_TIME.nullable().parse(time);
    await requireAnyPermission("tour.edit", "cards.edit");
    const db = await createClient();
    const cardId = await cardIdOfTour(db, id);
    if (!cardId) return t("forbidden");
    const { data: first, error: firstErr } = await db.from("tours").select("id,item:treatment_card_items!inner(card_id)")
      .eq("item.card_id", cardId).eq("planned", true).is("deleted_at", null).order("tour_date").limit(1);
    if (firstErr) throw firstErr;
    if (first[0]?.id !== id) return t("plannedNotFirst");
    const { data, error } = await db.from("tours").update({ planned: false, tour_date: day, tour_time: at })
      .eq("id", id).eq("planned", true).is("deleted_at", null).select("id");
    if (error) throw error;
    if (!data.length) return t("forbidden");
    await syncRoadmap(db, cardId);
  });
}

/**
 * Thêm / xoá 1 ghi chú trên timeline tour — cùng phạm vi như sửa tour: admin mọi tour;
 * người khác chỉ tour chưa xác nhận, KTV chỉ tour của mình. Xoá: chỉ người ghi hoặc admin.
 */
async function changeTourNotes(id: string, write: (ctx: Awaited<ReturnType<typeof context>>, notes: TimelineNote[]) => Promise<unknown>) {
  return run(async (t) => {
    z.uuid().parse(id);
    const ctx = await context("tour.edit");
    const { profile, isAdmin, db } = ctx;
    let read = db.from("tours").select("notes").eq("id", id).is("deleted_at", null);
    if (!isAdmin) {
      read = read.is("confirmed_at", null);
      if (profile.department === "technician") read = read.eq("technician_id", profile.id);
    }
    const { data, error } = await read.maybeSingle();
    if (error) throw error;
    if (!data) return t("forbidden");
    // Ghi nguyên tử qua RPC (không ghi đè cả mảng) → 2 người ghi cùng lúc không mất ghi chú.
    await write(ctx, (data.notes as TimelineNote[]) ?? []);
  });
}

const TOUR_NOTES = { table: "tours", column: "notes" } as const;

export async function addTourNote(id: string, input: NoteInput) {
  return changeTourNotes(id, ({ db, profile }) => appendNotes(db, TOUR_NOTES, id, [newNote(input, profile)]));
}

export async function deleteTourNote(id: string, noteId: string) {
  return changeTourNotes(id, async ({ db, profile }, notes) => {
    if (withoutNote(notes, noteId, profile)) await removeNote(db, TOUR_NOTES, id, noteId);
  });
}

/** Admin xác nhận (cần có KTV + dịch vụ chi tiết) hoặc bỏ xác nhận. */
export async function confirmTour(id: string, confirmed: boolean) {
  return run(async (t) => {
    z.uuid().parse(id);
    const { isAdmin, db } = await context("tour.edit");
    if (!isAdmin) return t("forbidden");
    let query = db.from("tours").update(confirmed
      ? { confirmed_at: new Date().toISOString() }
      : { confirmed_at: null })
      .eq("id", id).is("deleted_at", null);
    if (confirmed) {
      query = query.not("technician_id", "is", null).not("service_detail", "is", null);
    }
    const { data, error } = await query.select("id");
    if (error) throw error;
    if (!data.length) return confirmed ? t("confirmMissing") : t("forbidden");
  });
}

/** Xoá mềm: admin, hoặc người tạo khi tour chưa có KTV nhận. */
export async function deleteTour(id: string) {
  return run(async (t) => {
    z.uuid().parse(id);
    const { profile, isAdmin, db } = await context("tour.delete");
    // Tour dự kiến không xoá tay (sync sẽ sinh lại) — bỏ bước thì giảm số buổi trong thẻ.
    let query = db.from("tours").update({ deleted_at: new Date().toISOString() }).eq("id", id).is("deleted_at", null).eq("planned", false);
    if (!isAdmin) query = query.eq("created_by", profile.id).is("technician_id", null);
    const { data, error } = await query.select("id");
    if (error) throw error;
    if (!data.length) return t("forbidden");
    await syncCardOf(db, id);
  });
}

/** Lịch sử thao tác của tour (drawer tour) — nhật ký `card_audit` do trigger DB ghi, mới nhất trước. */
export async function getTourHistory(id: string): Promise<{ rows?: CardAudit[]; error?: string }> {
  try {
    await requireAnyPermission("tour.view", "tour.edit", "tour.delete");
    z.uuid().parse(id);
    const db = await createClient();
    const { data, error } = await db.from("card_audit").select("id,table_name,op,old_row,new_row,actor,at")
      .eq("table_name", "tours").eq("row_id", id).order("at", { ascending: false }).order("id").limit(200);
    if (error) throw error;
    return { rows: data as CardAudit[] };
  } catch (error) {
    return { error: normalizeError(error).message };
  }
}
