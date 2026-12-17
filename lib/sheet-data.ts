/**
 * Tạm tắt toàn bộ dữ liệu nhập từ Google Sheet cũ (sếp chốt 2026-12-16): coi như chưa nhập — mọi trang, hồ sơ 360°, ô chọn khách
 * và kiểm tra trùng SĐT đều bỏ qua dòng có `sheet_ref`. Dữ liệu vẫn nguyên trong DB.
 * Trước khi đổi lại thành true: gộp khách trùng SĐT và thẻ nhập lại (openspec/changes/hide-sheet-data/design.md).
 */
export const SHEET_ENABLED: boolean = false;

/** Đang tắt sheet → chỉ lấy dòng CRM (`sheet_ref` null); đang bật → giữ nguyên truy vấn. */
export const crmOnly = <Q>(q: Q, col = "sheet_ref"): Q =>
  SHEET_ENABLED ? q : (q as unknown as { is(c: string, v: null): Q }).is(col, null);

/** Cookie bật/tắt dữ liệu sheet cũ (xem `components/common/sheet-data.tsx`). "1" = hiện, còn lại = ẩn. */
export const SHEET_COOKIE = "show_sheet";

/** Ghi chú khách do script nhập sheet cũ ghi (`by = "Sheet"`, chữ "[Sheet] …") — ẩn ở danh sách khi tắt dữ liệu sheet. */
export const withoutSheetNotes = <T extends { by?: string | null }>(notes: T[] | null | undefined, show: boolean) =>
  (notes ?? []).filter((n) => show || n.by !== "Sheet");
