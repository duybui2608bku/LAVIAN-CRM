import { cookies } from "next/headers";

import { SHEET_COOKIE } from "@/lib/sheet-data";

/** Phía server: người dùng có bật "Hiện dữ liệu sheet cũ" không. */
export async function showSheetData() {
  return (await cookies()).get(SHEET_COOKIE)?.value === "1";
}
