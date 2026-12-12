import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import type { NoteInput, TimelineNote } from "@/types/note";
import { te } from "@/lib/errors/translate";

const noteInputSchema = z.object({
  title: z.string().trim().max(120).transform((v) => v || null),
  text: z.string().trim().min(1).max(10000),
}).strict();

/** Ghi chú mới từ input của client — server stamp id, thời gian, người ghi. */
export function newNote(input: NoteInput, author: { id: string; user_name?: string | null; email?: string | null }): TimelineNote {
  return {
    id: crypto.randomUUID(), ...noteInputSchema.parse(input), at: new Date().toISOString(),
    by: author.user_name || author.email || null, by_id: author.id,
  };
}

/** Ô ghi chú ở form tạo (lịch hẹn, tour) → ghi chú đầu tiên của timeline (trống = không có). `title` = nhãn chọn nhanh. */
export const initialNotes = (text: string | undefined, author: Parameters<typeof newNote>[1], title = "") =>
  text?.trim() ? [newNote({ title, text }, author)] : [];

/** Bỏ 1 ghi chú — chỉ người ghi hoặc admin. Không thấy ghi chú → null (không cần ghi). */
export async function withoutNote(notes: TimelineNote[], noteId: string, profile: { id: string; role: string }) {
  const target = notes.find((n) => n.id === noteId);
  if (!target) return null;
  if (target.by_id !== profile.id && profile.role !== "admin") {
    throw new AppError(await te("noteOwnerOnly"), { code: "FORBIDDEN", status: 403 });
  }
  return notes.filter((n) => n.id !== noteId);
}

/** Cột timeline ghi chú (jsonb mảng) — khớp danh sách cho phép trong RPC append_notes / remove_note. */
export type NoteTarget =
  | { table: "customers" | "tours"; column: "notes" }
  | { table: "clinic_appointments"; column: "notes" | "sales_notes" };

/** Nối ghi chú vào cuối mảng trong 1 câu UPDATE (không đọc-ghi đè → 2 người ghi cùng lúc không mất); DB đóng dấu người ghi + giờ. False = sai id. */
export async function appendNotes(db: SupabaseClient, target: NoteTarget, id: string, notes: unknown[]): Promise<boolean> {
  const { data, error } = await db.rpc("append_notes", { p_table: target.table, p_id: id, p_column: target.column, p_notes: notes });
  if (error) throw error;
  return data === true;
}

/** Bỏ 1 ghi chú theo id trong 1 câu UPDATE. DB chỉ bỏ ghi chú của chính người gọi (quản trị viên: mọi ghi chú). */
export async function removeNote(db: SupabaseClient, target: NoteTarget, id: string, noteId: string): Promise<boolean> {
  const { data, error } = await db.rpc("remove_note", { p_table: target.table, p_id: id, p_column: target.column, p_note_id: noteId });
  if (error) throw error;
  return data === true;
}
