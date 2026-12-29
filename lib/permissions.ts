// Phân quyền theo bộ phận — dùng chung server (trang, action) + client (menu, ẩn nút).
// Key quyền: `<module>.<action>`. Admin luôn toàn quyền; trang /users chỉ admin (không nằm trong cây).

export const PERMISSION_MODULES = {
  customers: ["view", "edit", "delete"],
  appointments: ["view", "edit", "delete"],
  cards: ["view", "edit", "delete"], // thẻ liệu trình — delete = huỷ thẻ (chỉ admin)
  tour: ["view", "edit", "delete", "upsell"], // upsell = Master mở thẻ của tour + bán thêm DV (không đụng tiền thu)
  // Trước services: thứ tự module = thứ tự chọn trang chủ (homePath) — CSKH vào /care, không rơi vào Dịch vụ.
  care: ["view", "edit"], // Chăm sóc khách hàng (/care/**) — edit = ghi / hoàn tác lượt hỏi thăm
  services: ["view", "edit", "delete"],
  reports: ["view"],
  telesales: ["view"],
  marketing: ["view", "edit"],
  referrals: ["view", "edit"], // Người giới thiệu (/referrals) — view = xem hoa hồng, edit = sửa người + ghi chi
} as const;

export type PermissionModule = keyof typeof PERMISSION_MODULES;
export type Permission = {
  [M in PermissionModule]: `${M}.${(typeof PERMISSION_MODULES)[M][number]}`;
}[PermissionModule];

export const MODULES = Object.keys(PERMISSION_MODULES) as PermissionModule[];

/** Route của module: mặc định `/<module>`; báo cáo Leader Telesales là trang con của Báo cáo. */
export const MODULE_PATHS: Record<PermissionModule, string> = {
  ...(Object.fromEntries(MODULES.map((m) => [m, `/${m}`])) as Record<PermissionModule, string>),
  telesales: "/reports/telesales",
};
export const ALL_PERMISSIONS = MODULES.flatMap((m) =>
  PERMISSION_MODULES[m].map((a) => `${m}.${a}` as Permission),
);

/** Quyền thực tế: admin = tất cả; còn lại = quyền của bộ phận (lọc key lạ). */
export function effectivePermissions(
  role: string | null | undefined,
  departmentPermissions: readonly string[] | null | undefined,
): Permission[] {
  if (role === "admin") return ALL_PERMISSIONS;
  return ALL_PERMISSIONS.filter((p) => departmentPermissions?.includes(p));
}

/** Module của 1 đường dẫn — khớp route dài nhất (/reports/telesales → telesales, không phải reports). */
export function moduleOfPath(path: string): PermissionModule | null {
  return (
    MODULES.filter((m) => path === MODULE_PATHS[m] || path.startsWith(`${MODULE_PATHS[m]}/`)).sort(
      (a, b) => MODULE_PATHS[b].length - MODULE_PATHS[a].length,
    )[0] ?? null
  );
}

/** Trang đầu tiên user được xem (null = không có quyền nào). */
export function homePath(permissions: readonly Permission[]): string | null {
  const m = MODULES.find((m) => permissions.includes(`${m}.view` as Permission));
  return m ? MODULE_PATHS[m] : null;
}

/**
 * Module được Sửa/Xoá mà không cần Xem: lịch hẹn tạo / xác nhận được ở trang Khách hàng, Booking,
 * Khách tiềm năng (vd Telesales) mà không vào menu /appointments.
 */
export const EDIT_WITHOUT_VIEW: readonly PermissionModule[] = ["appointments"];

/**
 * Chuẩn hoá sau khi tick: chọn Sửa/Xoá → tự thêm Xem (thiếu Xem thì không vào được trang);
 * bỏ Xem → bỏ luôn Sửa/Xoá của module đó (trừ EDIT_WITHOUT_VIEW). Trả về theo thứ tự ALL_PERMISSIONS.
 */
export function normalizePermissions(prev: readonly string[], next: readonly string[]): Permission[] {
  const set = new Set(next);
  for (const m of MODULES) {
    if (EDIT_WITHOUT_VIEW.includes(m)) continue;
    const keys = PERMISSION_MODULES[m].map((a) => `${m}.${a}`);
    if (prev.includes(`${m}.view`) && !set.has(`${m}.view`)) keys.forEach((k) => set.delete(k));
    else if (keys.some((k) => set.has(k))) set.add(`${m}.view`);
  }
  return ALL_PERMISSIONS.filter((p) => set.has(p));
}

/** Ai xem được Báo cáo Sales (/cards/report): "team" = cả team, "own" = số của mình, null = không được vào. */
export const salesReportScope = (p: { role?: string | null; department?: string | null } | null | undefined): "team" | "own" | null =>
  p?.role === "admin" || p?.department === "sales_leader" ? "team" : p?.department === "sales" ? "own" : null;

/** Ai xem được Báo cáo Master (/tour/report): quản trị viên + Master Leader (Telesales Leader có tour.view nhưng không xem công Master). */
export const canViewMasterReport = (p: { role?: string | null; department?: string | null } | null | undefined): boolean =>
  p?.role === "admin" || p?.department === "technician_leader";

/** Ai xem được Hiệu suất cá nhân của Telesales (/customers/performance): "team" = chọn từng người hoặc cả đội, "own" = chỉ số của mình. */
export const telesalesReportScope = (p: { department?: string | null; permissions: readonly string[] }): "team" | "own" | null =>
  p.permissions.includes("telesales.view") ? "team" : p.department === "telesales" ? "own" : null;

/** Người được tính số: phạm vi "own" thì luôn là chính mình, bỏ qua id gửi lên. null = cả đội. */
export const reportStaffId = (scope: "team" | "own", me: string, asked: string | null): string | null =>
  scope === "own" ? me : asked || null;
