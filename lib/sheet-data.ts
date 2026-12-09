/** Cookie bật/tắt dữ liệu sheet cũ (xem `components/common/sheet-data.tsx`). "1" = hiện, còn lại = ẩn. */
export const SHEET_COOKIE = "show_sheet";

/** Ghi chú khách do script nhập sheet cũ ghi (`by = "Sheet"`, chữ "[Sheet] …") — ẩn ở danh sách khi tắt dữ liệu sheet. */
export const withoutSheetNotes = <T extends { by?: string | null }>(notes: T[] | null | undefined, show: boolean) =>
  (notes ?? []).filter((n) => show || n.by !== "Sheet");
