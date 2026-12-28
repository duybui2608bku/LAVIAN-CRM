"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { requireAnyPermission, requirePermission } from "@/lib/auth";
import {
  cardCreateSchema, cardItemChangeSchema, cardItemSessionsSchema, cardItemsAddSchema, cardPaymentImagesSchema, cardPaymentSchema, cardRefundSchema, cardSplitSchema, cardTourSchema, extendsLaser, isTourable, tourKindDetail,
  vnToday, voucherAmount, type CardAudit,
} from "@/lib/cards";
import { normalizeError } from "@/lib/errors";
import { supaRange } from "@/lib/marketing";
import { sendCustomerMetaEvent } from "@/lib/meta-customer";
import { initialNotes } from "@/lib/notes";
import { syncRoadmap } from "@/lib/roadmap-sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { CARD_FIELDS, type TreatmentCard } from "@/types/card";
import { SALES_DEPARTMENTS } from "@/types/user";

type Result = { error?: string };
type T = Awaited<ReturnType<typeof getTranslations<"cards">>>;

// Lỗi nghiệp vụ do RPC / trigger DB raise (P0001) → key i18n `cards.error.*`.
const DB_ERRORS: Record<string, string> = {
  card_needs_items: "card_needs_items", customer_not_found: "customer_not_found", appointment_not_arrived: "appointment_not_arrived",
  card_cancelled: "cancelled", item_refunded: "itemUnavailable", tour_card_mismatch: "itemUnavailable",
  payment_over_due: "paymentOverDue", refund_over_paid: "refundOverPaid", service_group_taken: "groupTaken",
  item_has_tours: "itemHasTours", refund_pending: "refundPending",
  voucher_invalid: "voucherInvalid", voucher_expired: "voucherExpired", voucher_used: "voucherUsed",
  voucher_quota: "voucherQuota", sheet_card_readonly: "sheetReadonly",
  item_claimed: "itemClaimed", item_confirmed: "itemConfirmed", item_upgrade_only: "itemUpgradeOnly", value_below_paid: "valueBelowPaid", service_not_swappable: "itemUnavailable",
  split_over_total: "splitOverTotal", service_inactive: "itemUnavailable",
};

/** Lỗi nghiệp vụ DB (P0001) → câu i18n; null = lỗi khác. */
const knownError = (t: T, message: string) => {
  const known = Object.keys(DB_ERRORS).find((code) => message.includes(code));
  return known ? t(`error.${DB_ERRORS[known]}`) : null;
};

async function run(action: (t: T, db: Awaited<ReturnType<typeof createClient>>) => Promise<string | void>): Promise<Result> {
  const t = await getTranslations("cards");
  try {
    const error = await action(t, await createClient());
    if (error) return { error };
    // Thẻ hiện ở Thẻ liệu trình, Sales Management (cột Thẻ + Tài chính), Tour (lộ trình), Lịch sử upsale.
    for (const path of ["/cards", "/appointments", "/tour", "/upsells"]) revalidatePath(path);
    return {};
  } catch (error) {
    const message = normalizeError(error).message;
    const known = knownError(t, message);
    if (known) return { error: known };
    // 23505 = unique: lịch hẹn đã có thẻ đang hiệu lực.
    const code = error && typeof error === "object" && "code" in error ? error.code : null;
    return { error: code === "23505" ? t("error.appointmentHasCard") : message };
  }
}

const sum = (items: { price: number }[]) => items.reduce((s, i) => s + i.price, 0);

/** Thẻ còn hiệu lực (chưa huỷ, chưa hoàn) — null khi không có. */
async function openCard(db: Awaited<ReturnType<typeof createClient>>, id: string) {
  const { data, error } = await db.from("treatment_cards").select("id,customer_id")
    .eq("id", id).is("cancelled_at", null).is("refunded_at", null).maybeSingle();
  if (error) throw error;
  return data;
}

/** Bán thẻ (Sales Management): RPC tạo thẻ + DV, trừ cọc chưa dùng, khách → Đã mua. */
export async function createCard(input: z.input<typeof cardCreateSchema>) {
  return run(async (t, db) => {
    const values = cardCreateSchema.parse(input);
    await requirePermission("cards.edit");
    const { data: card, error } = await db.rpc("create_treatment_card", {
      p_customer_id: values.customer_id, p_appointment_id: values.appointment_id, p_items: values.items, p_note: values.note,
      p_voucher: values.voucher || null,
    });
    if (error) throw error;
    const { id: cardId, voucher_amount: voucher } = card as { id: string; voucher_amount: number };
    // Lộ trình lập lúc bán (ngày bắt đầu + ngày sửa tay) → tour dự kiến ngay.
    if (values.plan) await syncRoadmap(db, cardId, values.plan);
    // Meta: mua thẻ = tổng giá bán DV (chạy nền) — bỏ qua khi thẻ test.
    if (values.send_meta) after(async () => {
      await sendCustomerMetaEvent(db, "Purchase", cardId, values.customer_id, sum(values.items) - voucher);
      // Bán thẻ → DB tự đánh dấu lịch hôm nay Đã đến: gửi ShowUp như khi Sales bấm tay (đã gửi rồi thì tự bỏ qua).
      const { start, end } = supaRange(vnToday(), vnToday());
      const { data: visits, error: visitError } = await db.from("clinic_appointments").select("id")
        .eq("customer_id", values.customer_id).eq("checked_in", true).is("deleted_at", null).is("sheet_ref", null)
        .gte("scheduled_at", start).lt("scheduled_at", end);
      if (visitError) return console.error("[meta-capi] ShowUp đọc lịch lỗi:", visitError.message);
      for (const v of visits) await sendCustomerMetaEvent(db, "ShowUp", v.id, values.customer_id);
    });
    revalidatePath("/customers");
  });
}

/** "Dùng tiếp thẻ này": thẻ sheet cũ → thẻ CRM, giữ mã / dịch vụ / khoản thu / ngày thu. Bấm lần 2 không làm gì. */
export async function adoptSheetCard(cardId: string) {
  return run(async (_, db) => {
    z.uuid().parse(cardId);
    await requirePermission("cards.edit");
    must(await db.rpc("adopt_sheet_card", { p_card_id: cardId }));
    revalidatePath("/customers"); // cọc còn lại của khách có thể đổi
  });
}

/** Thẻ sheet chưa huỷ trong 60 ngày của khách → drawer bán thẻ nhắc dùng tiếp thay vì nhập lại thẻ trùng. */
export async function recentSheetCards(customerId: string): Promise<TreatmentCard[]> {
  z.uuid().parse(customerId);
  await requirePermission("cards.edit");
  const since = new Date(Date.now() - 60 * 86_400_000).toISOString();
  return must(await (await createClient()).from("treatment_cards").select(CARD_FIELDS).eq("customer_id", customerId)
    .not("sheet_ref", "is", null).is("cancelled_at", null).gte("created_at", since)
    .order("created_at", { ascending: false })) as unknown as TreatmentCard[];
}

/** Nút "Áp dụng" voucher ở drawer bán thẻ: kiểm tra mã của khách (đúng khách, khách chưa dùng voucher) → số tiền giảm. */
export async function checkCardVoucher(customerId: string, code: string): Promise<{ amount?: number; error?: string }> {
  const t = await getTranslations("cards");
  try {
    z.uuid().parse(customerId);
    const value = z.string().trim().min(1).max(20).parse(code);
    await requirePermission("cards.edit");
    const { data, error } = await (await createClient()).rpc("check_card_voucher", { p_customer_id: customerId, p_code: value });
    if (error) throw error;
    return { amount: Number(data) };
  } catch (error) {
    const message = normalizeError(error).message;
    return { error: knownError(t, message) ?? message };
  }
}

/** Sales tạo voucher 500.000 ngay lúc bán thẻ (RPC: khách đã có mã phát hôm nay → trả lại mã đó) → drawer tự áp dụng. */
export async function issueSalesVoucher(customerId: string): Promise<{ code?: string; amount?: number; error?: string }> {
  const t = await getTranslations("cards");
  try {
    z.uuid().parse(customerId);
    await requirePermission("cards.edit");
    const { data, error } = await (await createClient()).rpc("issue_sales_voucher", { p_customer_id: customerId });
    if (error) throw error;
    const v = data as { code: string; issued_on: string };
    return { code: v.code, amount: voucherAmount(v.issued_on) };
  } catch (error) {
    const message = normalizeError(error).message;
    return { error: knownError(t, message) ?? message };
  }
}

/**
 * Bán thêm dịch vụ vào thẻ — Sales (cards.edit) hoặc Master (tour.upsell, từ trang Tour). RLS: Master chỉ insert được
 * DV upsale đứng tên mình, không đụng khoản thu / hoàn / huỷ. `sharedSalesId` = Sales chia tour (Master chọn, phải là Sales).
 */
export async function addCardItems(cardId: string, input: z.input<typeof cardItemsAddSchema>, sendMeta = true, sharedSalesId: string | null = null) {
  return run(async (t, db) => {
    z.uuid().parse(cardId);
    z.boolean().parse(sendMeta);
    z.uuid().nullable().parse(sharedSalesId);
    const items = cardItemsAddSchema.parse(input);
    const profile = await requireAnyPermission("cards.edit", "tour.upsell");
    const card = await openCard(db, cardId);
    if (!card) return t("error.cancelled");
    // Master (không có cards.edit) chỉ bán thêm ở thẻ có tour mình đã nhận — tour Chờ nhận thì chưa được bán.
    if (!profile.permissions.includes("cards.edit")) {
      const { data: mine, error: mineErr } = await db.from("tours").select("id, item:treatment_card_items!inner(card_id)")
        .eq("item.card_id", cardId).eq("technician_id", profile.id).is("deleted_at", null).limit(1);
      if (mineErr) throw mineErr;
      if (!mine.length) return t("error.notClaimed");
    }
    if (sharedSalesId) {
      const { data: sales, error: salesErr } = await db.from("profiles").select("id")
        .eq("id", sharedSalesId).in("department", SALES_DEPARTMENTS).neq("status", "banned").maybeSingle();
      if (salesErr) throw salesErr;
      if (!sales) return t("error.sharedSalesInvalid");
    }
    const { data: added, error } = await db.from("treatment_card_items")
      .insert(items.map((i) => ({ ...i, card_id: cardId, created_by: profile.id, is_upsale: true, shared_sales_id: sharedSalesId }))).select("id");
    if (error) throw error;
    // Bán thêm mày / laser → lộ trình dự kiến tính lại. Master không sửa được tour dự kiến chưa có Master (tours_staff_guard)
    // → DV đã insert dưới RLS của Master xong, tính lại lộ trình của đúng thẻ này bằng client server.
    await syncRoadmap(profile.permissions.includes("cards.edit") ? db : createAdminClient(), cardId);
    // Meta: bán thêm = 1 Purchase nữa (giá DV thêm), mã theo DV đầu tiên vừa thêm.
    if (sendMeta) after(() => sendCustomerMetaEvent(db, "Purchase", added[0].id, card.customer_id, sum(items)));
  });
}

/**
 * Xoá 1 DV khỏi thẻ (bán nhầm / khách đổi ý): RPC chặn DV đã có tour thật, thẻ chỉ còn 1 DV.
 * Nhật ký thẻ (card_audit) tự ghi DV bị xoá. Lộ trình dự kiến tính lại.
 */
export async function deleteCardItem(itemId: string) {
  return run(async (t, db) => {
    z.uuid().parse(itemId);
    await requirePermission("cards.edit");
    const { data: item, error: readErr } = await db.from("treatment_card_items").select("card_id").eq("id", itemId).maybeSingle();
    if (readErr) throw readErr;
    if (!item) return t("error.itemUnavailable");
    const { error } = await db.rpc("delete_treatment_card_item", { p_item_id: itemId });
    if (error) throw error;
    await syncRoadmap(db, item.card_id);
  });
}

/**
 * Hoàn cả thẻ (tiền hoàn ≤ Đã thu). Admin: hoàn ngay / duyệt yêu cầu — thẻ khoá, tour dự kiến + Chờ nhận bị xoá.
 * Người khác (cards.edit): chỉ gửi yêu cầu, chờ admin duyệt.
 */
export async function refundCard(cardId: string, input: z.input<typeof cardRefundSchema>) {
  return run(async (_, db) => {
    z.uuid().parse(cardId);
    const { amount, method, note } = cardRefundSchema.parse(input);
    const profile = await requirePermission("cards.edit");
    const rpc = profile.role === "admin" ? "refund_treatment_card" : "request_card_refund";
    const { error } = await db.rpc(rpc, { p_card_id: cardId, p_amount: amount, p_method: method, p_note: note });
    if (error) throw error;
    revalidatePath("/customers");
  });
}

/** Admin từ chối yêu cầu hoàn: xoá yêu cầu, thẻ dùng tiếp như cũ (người yêu cầu nhận thông báo). */
export async function rejectCardRefund(cardId: string) {
  return run(async (t, db) => {
    z.uuid().parse(cardId);
    const profile = await requirePermission("cards.edit");
    if (profile.role !== "admin") return t("error.forbidden");
    const { data, error } = await db.from("treatment_cards")
      .update({ refund_requested_at: null, refund_requested_by: null, refund_request_amount: null, refund_request_method: null, refund_request_note: "" })
      .eq("id", cardId).is("refunded_at", null).is("cancelled_at", null).not("refund_requested_at", "is", null).select("id");
    if (error) throw error;
    if (!data.length) return t("error.cancelled");
  });
}

/** Thu tiền (âm = hoàn tiền khách). */
export async function addCardPayment(cardId: string, input: z.input<typeof cardPaymentSchema>) {
  return run(async (t, db) => {
    z.uuid().parse(cardId);
    const values = cardPaymentSchema.parse(input);
    const profile = await requirePermission("cards.edit");
    if (!(await openCard(db, cardId))) return t("error.cancelled");
    const { error } = await db.from("treatment_card_payments").insert({ ...values, card_id: cardId, created_by: profile.id });
    if (error) throw error;
  });
}

/** Thêm ảnh vào khoản thu đã lưu — RPC chỉ nối thêm, không sửa được số tiền hay gỡ ảnh cũ. */
export async function addCardPaymentImages(paymentId: string, images: string[]) {
  return run(async (_, db) => {
    z.uuid().parse(paymentId);
    const values = cardPaymentImagesSchema.parse(images);
    await requirePermission("cards.edit");
    must(await db.rpc("add_card_payment_images", { p_payment_id: paymentId, p_images: values }));
  });
}

/** Xoá 1 lần thu nhập nhầm — chỉ admin. */
export async function deleteCardPayment(paymentId: string) {
  return run(async (t, db) => {
    z.uuid().parse(paymentId);
    const profile = await requirePermission("cards.edit");
    if (profile.role !== "admin") return t("error.forbidden");
    const { error } = await db.from("treatment_card_payments").delete().eq("id", paymentId);
    if (error) throw error;
  });
}

/**
 * Huỷ thẻ tạo nhầm — chỉ admin, chưa thu tiền (đã thu → dùng Hoàn thẻ), chưa có tour nào có Master nhận.
 * Tour chưa ai nhận (dự kiến + Chờ nhận) xoá mềm cùng thẻ. Cọc đã trừ được trả lại cho thẻ sau.
 */
export async function cancelCard(cardId: string) {
  return run(async (t, db) => {
    z.uuid().parse(cardId);
    const profile = await requirePermission("cards.delete");
    if (profile.role !== "admin") return t("error.forbidden");
    // Thẻ đã thu tiền: huỷ sẽ làm khoản thu biến khỏi báo cáo → phải ghi khoản hoàn (số âm) trước.
    const { data: paid, error: paidErr } = await db.from("treatment_card_payments").select("amount").eq("card_id", cardId);
    if (paidErr) throw paidErr;
    if (paid.reduce((s, p) => s + p.amount, 0) !== 0) return t("error.hasPayments");
    const { data: tours, error: toursErr } = await db.from("tours").select("id,technician_id,item:treatment_card_items!inner(card_id)")
      .eq("item.card_id", cardId).is("deleted_at", null);
    if (toursErr) throw toursErr;
    if (tours.some((x) => x.technician_id)) return t("error.hasTours");
    if (tours.length) {
      // Lọc lại technician_id null: Master vừa nhận giữa chừng thì tour đó không bị xoá → dừng huỷ.
      const { data: removed, error: delErr } = await db.from("tours").update({ deleted_at: new Date().toISOString() })
        .in("id", tours.map((x) => x.id)).is("technician_id", null).is("deleted_at", null).select("id");
      if (delErr) throw delErr;
      if (removed.length !== tours.length) return t("error.hasTours");
    }
    const { data, error } = await db.from("treatment_cards")
      .update({ cancelled_at: new Date().toISOString(), cancelled_by: profile.id })
      .eq("id", cardId).is("cancelled_at", null).select("id");
    if (error) throw error;
    if (!data.length) return t("error.cancelled");
  });
}

/**
 * Đổi dịch vụ (cùng nhóm) / giá của 1 dòng thẻ sau khi bán — khách nâng cấp kỹ thuật, nhập nhầm giá. RPC chặn khi tour đã xác nhận,
 * Master đã nhận tour mà không phải nâng cấp (DV khác, giá cao hơn), hoặc giá trị thẻ thấp hơn số đã nhận. Tour đổi DV theo, giữ ngày + Master. Không gửi Meta, không tính upsale.
 */
export async function updateCardItem(itemId: string, input: z.input<typeof cardItemChangeSchema>) {
  return run(async (_, db) => {
    z.uuid().parse(itemId);
    const { service_id, price } = cardItemChangeSchema.parse(input);
    await requirePermission("cards.edit");
    const { error } = await db.rpc("update_treatment_card_item", { p_item_id: itemId, p_service_id: service_id, p_price: price });
    if (error) throw error;
  });
}

/**
 * Chia lại giá các dòng thẻ + thêm DV còn thiếu của gói đã bán, trong 1 lần lưu (RPC, chỉ kiểm tổng cuối — xem splitPrices).
 * DV thêm ở đây không tính upsale, không gửi Meta.
 */
export async function splitCardPrices(cardId: string, input: z.input<typeof cardSplitSchema>) {
  return run(async (_, db) => {
    z.uuid().parse(cardId);
    const { prices, added } = cardSplitSchema.parse(input);
    await requirePermission("cards.edit");
    const { error } = await db.rpc("split_treatment_card_prices", { p_card_id: cardId, p_prices: prices, p_added: added });
    if (error) throw error;
    if (added.length) await syncRoadmap(db, cardId);
  });
}

/** Sửa số buổi 1 DV trong thẻ: DV chưa hoàn, thẻ chưa huỷ, không nhỏ hơn số tour đã có. */
export async function updateCardItemSessions(itemId: string, sessions: number) {
  return run(async (t, db) => {
    z.uuid().parse(itemId);
    const value = cardItemSessionsSchema.parse(sessions);
    await requirePermission("cards.edit");
    const { data: item, error: readErr } = await db.from("treatment_card_items").select("card_id")
      .eq("id", itemId).is("refunded_at", null).maybeSingle();
    if (readErr) throw readErr;
    if (!item || !(await openCard(db, item.card_id))) return t("error.cancelled");
    const { count, error: countErr } = await db.from("tours").select("id", { count: "exact", head: true })
      .eq("card_item_id", itemId).is("deleted_at", null).eq("planned", false);
    if (countErr) throw countErr;
    if (value < (count ?? 0)) return t("error.sessionsBelowUsed", { used: count ?? 0 });
    const { error } = await db.from("treatment_card_items").update({ sessions: value }).eq("id", itemId).is("refunded_at", null);
    if (error) throw error;
    await syncRoadmap(db, item.card_id); // số buổi Laser = laser dự kiến → tính lại lộ trình
  });
}

/**
 * Tạo tour từ thẻ: mỗi dịch vụ chọn = 1 tour (khách, dịch vụ, Hoá đơn = giá bán lấy từ thẻ — cơ sở tính công Master) theo Loại;
 * số lần server tự tính theo tour đã có của dòng DV (tourKindDetail). Tour vào "Chờ nhận" như cũ.
 * Chặn DV không tạo tour (mực, phí Master); vượt số buổi chỉ admin, trừ gói laser full treatment (`extendsLaser`): tự cộng buổi.
 */
export async function createCardTours(cardId: string, input: z.input<typeof cardTourSchema>) {
  return run(async (t, db) => {
    z.uuid().parse(cardId);
    const values = cardTourSchema.parse(input);
    const profile = await requirePermission("cards.edit");
    const card = await openCard(db, cardId);
    if (!card) return t("error.cancelled");
    const ids = values.items.map((i) => i.card_item_id);
    const [{ data: items, error }, { data: existing, error: toursErr }, { data: planned, error: plannedErr }] = await Promise.all([
      db.from("treatment_card_items").select("id,service_id,sessions,service:services(group_id,name,tourable)")
        .eq("card_id", cardId).is("refunded_at", null).in("id", ids),
      db.from("tours").select("card_item_id,tour_date,service_detail").in("card_item_id", ids).is("deleted_at", null).eq("planned", false),
      db.from("tours").select("id,card_item_id").in("card_item_id", ids).is("deleted_at", null).eq("planned", true).order("tour_date"),
    ]);
    if (error) throw error;
    if (toursErr) throw toursErr;
    if (plannedErr) throw plannedErr;
    // Join many-to-one trả object (kiểu suy ra của supabase-js là mảng).
    if (items.length !== values.items.length || !items.every((i) => isTourable(i as unknown as { service: { group_id: string; tourable: boolean } | null })))
      return t("error.itemUnavailable");
    const usedOf = (id: string) => (existing ?? []).filter((x) => x.card_item_id === id).length;
    const full = items.filter((i) => usedOf(i.id) >= i.sessions);
    const extend = full.filter((i) => extendsLaser(i.service as unknown as { group_id: string; name: string } | null));
    if (profile.role !== "admin" && full.length > extend.length) return t("error.overSessions");
    for (const i of extend) {
      const { error: extendErr } = await db.from("treatment_card_items").update({ sessions: usedOf(i.id) + 1 }).eq("id", i.id);
      if (extendErr) throw extendErr;
    }
    const notes = initialNotes(values.note, profile);
    const rows = values.items.map(({ card_item_id, kind }) => {
      const item = items.find((i) => i.id === card_item_id)!;
      return {
        tour_date: values.tour_date, tour_time: values.tour_time, customer_id: card.customer_id, service_id: item.service_id, card_item_id,
        notes, created_by: profile.id,
        ...tourKindDetail(kind, values.tour_date, (existing ?? []).filter((x) => x.card_item_id === card_item_id)),
      };
    });
    // DV đã có tour dự kiến → dùng tour dự kiến sớm nhất làm tour thật (giữ id, không tạo trùng); còn lại tạo mới.
    const reuse = (itemId: string) => planned?.find((p) => p.card_item_id === itemId)?.id;
    const writes = rows.map((row) => {
      const id = reuse(row.card_item_id);
      return id
        ? db.from("tours").update({ ...row, planned: false, date_pinned: false }).eq("id", id).eq("planned", true).select("id")
        : db.from("tours").insert(row as Record<string, unknown>);
    });
    const results = await Promise.all(writes);
    for (const { error: writeErr } of results) if (writeErr) throw writeErr;
    await syncRoadmap(db, cardId);
    // Cập nhật mà không trúng dòng nào (data rỗng): người khác vừa chốt tour dự kiến đó → không báo "đã tạo" giả.
    if (results.some((r) => r.data?.length === 0)) return t("error.tourTaken");
  });
}

/** Lịch sử thao tác của thẻ (drawer thẻ) — nhật ký `card_audit` do trigger DB ghi, mới nhất trước. */
export async function getCardHistory(cardId: string): Promise<{ rows?: CardAudit[]; error?: string }> {
  try {
    await requirePermission("cards.view");
    z.uuid().parse(cardId);
    const db = await createClient();
    const { data, error } = await db.from("card_audit").select("id,table_name,op,old_row,new_row,actor,at")
      .eq("card_id", cardId).order("at", { ascending: false }).order("id").limit(300);
    if (error) throw error;
    return { rows: data as CardAudit[] };
  } catch (error) {
    return { error: normalizeError(error).message };
  }
}
