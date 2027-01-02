/**
 * Menu theo vai trò (openspec `menu-by-role`) — nguồn duy nhất cho cả sidebar / menu điện thoại (layout) lẫn chặn đường dẫn (`openPage` ở lib/auth.ts):
 * không thấy trong menu thì gõ địa chỉ cũng không vào được. Thuần, có test theo từng bộ phận (lib/menu.test.ts).
 */
import { canReviewLeave } from "./leave.ts";
import { canViewMasterReport, moduleOfPath, salesReportScope, telesalesReportScope, type Permission } from "./permissions.ts";

export type Viewer = { role?: string | null; department?: string | null; extra_department?: string | null; permissions: readonly Permission[] };
/** "all" = mọi người đã đăng nhập (RLS lọc dòng); "admin" = chỉ quản trị viên. */
type Rule = "all" | "admin" | Permission | ((v: Viewer) => boolean);
type Entry = {
  key: string;
  href: string;
  rule: Rule;
  /** Tên khi mục con đứng một mình (người xem không có trang cha). */
  solo?: string;
  /** Không hiện trong menu, vẫn chặn đường dẫn theo `rule`. */
  hidden?: boolean;
  children?: readonly Entry[];
};

// Cha + con luôn sổ, con thụt lề (sếp chốt 2026-12-03). Icon theo `key` ở components/layout/app-shell.tsx.
const MAIN: readonly Entry[] = [
  {
    key: "customers", href: "/customers", rule: "customers.view",
    // Trang làm việc của Telesales: cần quyền sửa khách. Bộ phận chỉ được xem khách (vd Sales Leader) không thấy.
    children: [
      { key: "potential", href: "/customers/potential", rule: "customers.edit" },
      { key: "bookings", href: "/customers/bookings", rule: "customers.edit" },
      { key: "smaxReport", href: "/customers/smax-report", rule: "customers.edit" },
      // Telesales xem số của mình; Trưởng nhóm, quản trị viên chọn được từng người.
      { key: "performance", href: "/customers/performance", rule: (v) => v.permissions.includes("customers.view") && !!telesalesReportScope(v) },
      { key: "telesales", href: "/reports/telesales", rule: "telesales.view" },
    ],
  },
  {
    key: "appointments", href: "/appointments", rule: "appointments.view",
    children: [
      { key: "cards", href: "/cards", rule: "cards.view" },
      { key: "referrals", href: "/referrals", rule: "referrals.view" },
      // Đường dẫn dưới /cards vì `canEnter` còn chặn theo module của đường dẫn (Sales có cards.view, không có reports.view).
      { key: "salesReport", href: "/cards/report", rule: (v) => v.permissions.includes("cards.view") && !!salesReportScope(v) },
    ],
  },
  {
    key: "tour", href: "/tour", rule: "tour.view",
    children: [
      // Lịch sử tour & upsale: ai bán thêm được (Sales cards.edit / Master tour.upsell).
      { key: "upsells", href: "/upsells", solo: "upsellHistory",
        rule: (v) => v.permissions.some((p) => p === "cards.edit" || p === "tour.upsell") },
      { key: "masterReport", href: "/tour/report", rule: (v) => v.permissions.includes("tour.view") && canViewMasterReport(v) },
    ],
  },
  { key: "care", href: "/care/cards", rule: "care.view" },
  { key: "documents", href: "/documents", rule: "all" },
  {
    key: "leave", href: "/leave", rule: "all",
    children: [
      { key: "leaveCalendar", href: "/leave/calendar", rule: "all" },
      { key: "leaveApprovals", href: "/leave/approvals", rule: canReviewLeave },
    ],
  },
  {
    key: "feedback", href: "/feedback", rule: "all",
    // Nhân viên hỏi trợ lý những gì (openspec `crm-assistant`). Ẩn khỏi menu 2026-12-29, trang vẫn mở được bằng địa chỉ.
    children: [{ key: "assistantLog", href: "/feedback/assistant", rule: "admin", hidden: true }],
  },
];

const ADMIN: readonly Entry[] = [
  // Báo cáo tổng. Báo cáo từng bộ phận nằm ở menu của bộ phận đó (MAIN).
  { key: "reports", href: "/reports", rule: "reports.view" },
  // Sổ thu chi + nhập Chi khác (openspec `cash-book`).
  { key: "finance", href: "/finance", rule: "admin", children: [{ key: "expenses", href: "/finance/expenses", rule: "admin" }] },
  { key: "marketing", href: "/marketing", rule: "marketing.view" },
  // Đánh giá của khách gửi từ /review (openspec `customer-ratings`).
  { key: "ratings", href: "/ratings", rule: "admin" },
  { key: "users", href: "/users", rule: "admin", children: [{ key: "permissions", href: "/users/permissions", rule: "admin" }] },
  { key: "services", href: "/services", rule: "services.view" },
  { key: "vouchers", href: "/vouchers", rule: "admin" },
];

const allowed = ({ rule }: Entry, v: Viewer) =>
  rule === "all" ? true : rule === "admin" ? v.role === "admin" : typeof rule === "function" ? rule(v) : v.permissions.includes(rule);

export type MenuLink = { key: string; href: string; /** Khoá chữ ở `nav.*`; thiếu = `key`. */ label?: string };
/** `group`: không có quyền trang cha mà còn ≥ 2 con → cha chỉ là nhãn nhóm, `href` = con đầu tiên. */
export type MenuItem = MenuLink & { children: MenuLink[]; group?: boolean };

const visible = (items: readonly Entry[], v: Viewer): MenuItem[] =>
  items.flatMap((i): MenuItem[] => {
    const open = (i.children ?? []).filter((c) => !c.hidden && allowed(c, v));
    const children = open.map(({ key, href }) => ({ key, href }));
    if (allowed(i, v)) return [{ key: i.key, href: i.href, children }];
    // Không được vào trang cha: 1 con thì con đứng riêng, không bày tên trang cha ra.
    if (open.length === 1) return [{ ...children[0], label: open[0].solo, children: [] }];
    return open.length ? [{ key: i.key, href: children[0].href, children, group: true }] : [];
  });

/**
 * Menu của 1 người. Quản trị viên: 2 nhóm Vận hành / Quản trị. Người khác: 1 danh sách (không có nhóm "Quản trị"),
 * trang việc của mình trước, trang chung (tài liệu, nghỉ phép, góp ý) sau.
 */
export function visibleMenu(v: Viewer): { main: MenuItem[]; admin: MenuItem[] } {
  const main = visible(MAIN, v);
  const admin = visible(ADMIN, v);
  if (v.role === "admin") return { main, admin };
  const shared = new Set(MAIN.filter((i) => i.rule === "all").map((i) => i.key));
  return { main: [...main.filter((i) => !shared.has(i.key)), ...admin, ...main.filter((i) => shared.has(i.key))], admin: [] };
}

const ENTRIES = [...MAIN, ...ADMIN].flatMap((i) => [i, ...(i.children ?? [])]).sort((a, b) => b.href.length - a.href.length);

/** Đường dẫn có được mở không, theo đúng luật hiện menu (khớp mục dài nhất). Đường dẫn ngoài menu → true. */
export function canOpenPath(path: string, v: Viewer): boolean {
  const entry = ENTRIES.find((e) => path === e.href || path.startsWith(`${e.href}/`));
  return !entry || allowed(entry, v);
}

/** Mở được trang không: quản trị viên vào mọi trang; còn lại theo luật menu + quyền "<module>.view" của đường dẫn. */
export function canEnter(path: string, v: Viewer): boolean {
  if (v.role === "admin") return true;
  const mod = moduleOfPath(path);
  return canOpenPath(path, v) && (mod === null || v.permissions.includes(`${mod}.view`));
}
