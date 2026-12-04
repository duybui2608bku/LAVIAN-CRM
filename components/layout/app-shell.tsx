"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Button, Drawer, Dropdown, Layout, Menu, Segmented, Switch, type MenuProps } from "antd";
import {
  BellRing,
  Sparkles,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  Check,
  ChevronDown,
  Headset,
  CreditCard,
  FileText,
  Folder,
  Inbox,
  Languages,
  LayoutGrid,
  LockKeyhole,
  LogOut,
  Megaphone,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Handshake,
  HeartHandshake,
  TrendingUp,
  UserCog,
  UserPen,
  Users,
  Wallet,
} from "lucide-react";

import { useConfirm } from "@/components/common/confirm-action";
import { useSwitchLocale } from "@/components/common/language-switcher";
import { LocaleFlag } from "@/components/common/locale-flag";
import { UserAvatar } from "@/components/common/user-avatar";
import { Logo } from "@/components/layout/logo";
import { NotificationBell, useNotifications } from "@/components/layout/notification-bell";
import { ProfileDialog } from "@/components/layout/profile-dialog";
import { CurrentUserProvider, PermissionsProvider } from "@/components/common/permissions";
import { useMounted } from "@/hooks/use-mounted";
import { localeLabels, locales, type Locale } from "@/i18n/config";
import { signOut } from "@/lib/actions/auth";
import { DOCUMENT_CATEGORIES } from "@/lib/document-categories";
import type { Permission } from "@/lib/permissions";
import { REMINDERS_ENABLED } from "@/lib/reminders";
import { cn } from "@/lib/utils";
import type { NavDocument } from "@/types/document";

// Cookie giữ trạng thái thu gọn qua lần tải lại (layout server đọc lại → không nháy).
const COLLAPSE_COOKIE = "sidebar_state";

// Chỉ giữ mục có trang thật. Thêm dần khi dựng tính năng.
// Menu cha + con luôn sổ, con chỉ thụt lề (sếp chốt 2026-12-03, bỏ nét cây). Mỗi mục xét quyền riêng
// (`perm`, mặc định `<key>.view`) — xem `allowed()` trong AppShell.
const ITEMS = [
  {
    key: "customers",
    href: "/customers",
    icon: Users,
    children: [
      { key: "potential", href: "/customers/potential", icon: Sparkles, perm: "customers.view" },
      { key: "bookings", href: "/customers/bookings", icon: CalendarCheck, perm: "customers.view" },
      { key: "reminders", href: "/customers/reminders", icon: BellRing, perm: "customers.view" },
      { key: "smaxReport", href: "/customers/smax-report", icon: Inbox, perm: "customers.view" },
    ],
  },
  { key: "care", href: "/care/cards", icon: HeartHandshake },
  {
    // Quản lý bán hàng.
    key: "appointments",
    href: "/appointments",
    icon: CalendarDays,
    children: [
      { key: "cards", href: "/cards", icon: CreditCard },
      { key: "referrals", href: "/referrals", icon: Handshake },
    ],
  },
  {
    key: "tour",
    href: "/tour",
    icon: Wallet,
    // Lịch sử tour & upsale: ai bán thêm được (Sales cards.edit / Master tour.upsell) — không thuộc module nào (proxy không chặn).
    // Không có tour.view → "Tour" thành nhãn nhóm, bấm mở /upsells.
    children: [{ key: "upsells", href: "/upsells", icon: TrendingUp }],
  },
  { key: "documents", href: "/documents", icon: BookOpen },
] as const;

const ADMIN_ITEMS = [
  {
    key: "reports",
    href: "/reports",
    icon: ChartColumn,
    children: [{ key: "telesales", href: "/reports/telesales", icon: Headset }],
  },
  { key: "marketing", href: "/marketing", icon: Megaphone },
  {
    key: "users",
    href: "/users",
    icon: UserCog,
    children: [{ key: "permissions", href: "/users/permissions", icon: LockKeyhole }],
  },
  { key: "services", href: "/services", icon: Briefcase },
] as const;

// Tab dưới điện thoại: 3 trang đầu theo thứ tự này (thiếu quyền thì lấy trang kế tiếp trong menu).
const TAB_KEYS: readonly string[] = ["customers", "care", "appointments", "cards", "tour"];

type NavLink = { key: string; href: string; icon: typeof Users; perm?: Permission };
/** `group`: user không có quyền trang cha → cha chỉ là nhãn nhóm, `href` = con đầu tiên được phép. */
type NavItem = NavLink & { children?: readonly NavLink[]; group?: boolean };

// Trải cây thành danh sách trang (cha có trang riêng + các con): sidebar thu gọn, sheet điện thoại, tìm mục đang chọn.
const flatten = (items: readonly NavItem[]): NavLink[] =>
  items.flatMap((i) => [...(i.group ? [] : [i]), ...(i.children ?? [])]);

type Account = { userName?: string; avatarUrl?: string | null };

const DOCS_KEY = "sub:documents";
const docHref = (id: string) => `/documents/${id}`;
// Tầng bộ phận trong menu Tài liệu: leader gộp vào nhóm gốc (Sales Leader → Sales) để tài liệu không lặp;
// "all" = tài liệu không giới hạn bộ phận.
const DOC_TEAMS = ["all", "telesales", "sales", "technician", "customer_care"] as const;
const docTeams = (d: NavDocument): string[] =>
  d.departments.length ? [...new Set(d.departments.map((x) => x.replace(/_leader$/, "")))] : ["all"];
const docKey = (d: NavDocument, team: string) => `doc:${d.category}:${team}:${d.id}`;
/** Nhánh menu cần mở để thấy trang hiện tại: /documents/<id>(/edit) → Tài liệu › danh mục › bộ phận đầu tiên. */
const docOpenKeys = (pathname: string, docs: readonly NavDocument[]): string[] => {
  if (pathname !== "/documents" && !pathname.startsWith("/documents/")) return [];
  const doc = docs.find((d) => pathname.startsWith(docHref(d.id)));
  return doc ? [DOCS_KEY, `cat:${doc.category}`, `cat:${doc.category}:${docTeams(doc)[0]}`] : [DOCS_KEY];
};

/**
 * Khung app. Desktop + tablet ngang (≥ lg): sidebar kiểu Linear/Attio (logo, menu chia nhóm) + header (thu gọn sidebar, chuông, tài khoản).
 * Điện thoại + tablet dọc (< lg, 1024px): như app — thanh trên (logo + chuông + avatar), thanh tab dưới (3 trang chính + Menu),
 * "Menu" mở bottom sheet chứa mọi trang còn lại (kể cả trang con, chia nhóm như desktop) + tài khoản.
 */
export function AppShell({
  defaultCollapsed,
  isAdmin,
  permissions,
  userId,
  userName,
  avatarUrl,
  documents,
  children,
}: {
  defaultCollapsed: boolean;
  isAdmin: boolean;
  permissions: Permission[];
  userId: string | null;
  documents: readonly NavDocument[];
  children: React.ReactNode;
} & Account) {
  const t = useTranslations();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const openProfile = () => setProfileOpen(true);
  const notifications = useNotifications(userId);
  // Submenu đang mở: sidebar mở rộng (inline) và thu gọn (popup) giữ riêng — không thì popup tự bật khi thu gọn.
  const [openKeys, setOpenKeys] = useState(() => docOpenKeys(pathname, documents));
  const [popupKeys, setPopupKeys] = useState<string[]>([]);
  // Đổi trang (vd. bấm thẻ ở /documents) → tự mở nhánh chứa tài liệu đang xem. Chỉnh state lúc render, không useEffect.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    const need = docOpenKeys(pathname, documents).filter((k) => !openKeys.includes(k));
    if (need.length) setOpenKeys([...openKeys, ...need]);
  }

  const toggle = () => {
    setCollapsed(!collapsed);
    document.cookie = `${COLLAPSE_COOKIE}=${collapsed}; path=/; max-age=31536000`;
  };

  // Menu theo quyền "<module>.view" (proxy.ts chặn route tương ứng); /users chỉ admin.
  const allowed = ({ key, perm }: NavLink) => {
    if (key === "users" || key === "permissions") return isAdmin;
    // Tài liệu: mọi user — RLS lọc theo bộ phận ở từng tài liệu.
    if (key === "documents") return true;
    if (key === "reminders") return REMINDERS_ENABLED && permissions.includes("customers.view");
    if (key === "upsells") return isAdmin || permissions.includes("cards.edit") || permissions.includes("tour.upsell");
    return permissions.includes(perm ?? (`${key}.view` as Permission));
  };
  // Giữ con được phép; cha không có quyền mà còn con → cha thành nhãn nhóm (bấm mở con đầu tiên), hết con thì ẩn.
  const visible = (items: readonly NavItem[]): NavItem[] =>
    items.flatMap((i) => {
      const children = (i.children ?? []).filter(allowed);
      if (allowed(i)) return [{ ...i, children }];
      return children.length ? [{ ...i, group: true, href: children[0].href, children }] : [];
    });
  const main = visible(ITEMS);
  const admin = visible(ADMIN_ITEMS);
  const all: readonly NavItem[] = [...main, ...admin];
  const pages = flatten(all);
  // Điện thoại: tối đa 3 tab dưới; "Menu" chứa MỌI trang được phép (trải phẳng) chưa là tab dưới.
  const tabs = [...new Set([...pages.filter((i) => TAB_KEYS.includes(i.key)), ...pages])].slice(0, 3);
  const sheetGroups = [
    { label: t("nav.groupMain"), items: flatten(main) },
    { label: t("nav.groupAdmin"), items: flatten(admin) },
  ]
    .map((g) => ({ ...g, items: g.items.filter((i) => !tabs.some((tab) => tab.href === i.href)) }))
    .filter((g) => g.items.length);
  // Khớp dài nhất: /users/permissions chọn "Phân quyền", không phải "Danh sách".
  const currentDoc = documents.find((d) => pathname.startsWith(docHref(d.id)));
  const selected = currentDoc
    ? docHref(currentDoc.id)
    : pages
      .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? pathname;
  // Tài liệu thuộc nhiều bộ phận hiện ở nhiều nhánh → tô sáng mọi chỗ.
  const selectedKeys = currentDoc ? docTeams(currentDoc).map((team) => docKey(currentDoc, team)) : [selected];
  const link = ({ key, href, icon: Icon }: NavLink) => ({
    key: href,
    icon: <Icon className="size-4" />,
    label: <Link href={href} prefetch={false}>{t(`nav.${key}`)}</Link>,
  });
  // Tài liệu (menu động): Tổng quan + danh mục › bộ phận › tài liệu (chỉ hiện nhánh có tài liệu).
  // Thu gọn submenu được (tài liệu nhiều, khác các nhóm khác luôn sổ). Chưa có tài liệu nào → link thường.
  const docsMenu = (i: NavItem): NonNullable<MenuProps["items"]>[number] => {
    const Icon = i.icon;
    return {
      key: DOCS_KEY,
      icon: <Icon className="size-4" />,
      label: t("nav.documents"),
      children: [
        link({ ...i, key: "documentsAll", icon: LayoutGrid }),
        ...DOCUMENT_CATEGORIES.flatMap(({ value }) => {
          const docs = documents.filter((d) => d.category === value);
          if (!docs.length) return [];
          return [
            {
              key: `cat:${value}`,
              icon: <Folder className="size-4" />,
              label: t(`documents.cat_${value}`),
              children: DOC_TEAMS.flatMap((team) => {
                const teamDocs = docs.filter((d) => docTeams(d).includes(team));
                if (!teamDocs.length) return [];
                return [
                  {
                    key: `cat:${value}:${team}`,
                    icon: <Users className="size-4" />,
                    label: team === "all" ? t("documents.allDepartments") : t(`users.dept_${team}`),
                    children: teamDocs.map((d) => ({
                      key: docKey(d, team),
                      icon: <FileText className="size-3.5" />,
                      title: d.title,
                      label: <Link href={docHref(d.id)} prefetch={false}>{d.title}</Link>,
                    })),
                  },
                ];
              }),
            },
          ];
        }),
      ],
    };
  };
  // Mở rộng: cha rồi các con thụt lề (`.nav-child` ở globals.css).
  // Thu gọn: chỉ icon cha; cha có con → submenu, rê chuột hiện popup gồm trang cha + các con.
  const toMenu = (items: readonly NavItem[], tree: boolean): NonNullable<MenuProps["items"]> =>
    tree
      ? items.flatMap((i) => i.key === "documents" && documents.length ? [docsMenu(i)] : [
          // Cha-nhóm trùng href với con đầu → key riêng (Menu cần key duy nhất).
          { ...link(i), key: i.group ? `group:${i.key}` : i.href },
          ...(i.children ?? []).map((c) => ({ ...link(c), className: "nav-child" })),
        ])
      : items.map((i) => {
          if (i.key === "documents" && documents.length) return docsMenu(i);
          if (!i.children?.length) return link(i);
          const Icon = i.icon;
          return {
            key: `sub:${i.key}`,
            icon: <Icon className="size-4" />,
            label: t(`nav.${i.key}`),
            children: [...(i.group ? [] : [link(i)]), ...i.children.map((c) => link(c))],
          };
        });

  const menuItems = (compact: boolean): MenuProps["items"] => {
    if (!main.length || !admin.length) return toMenu(all, !compact);
    // Thu gọn: tiêu đề nhóm không đọc được → thay bằng vạch ngăn.
    if (compact) return [...toMenu(main, false), { type: "divider" }, ...toMenu(admin, false)];
    return [
      { type: "group", key: "main", label: t("nav.groupMain"), children: toMenu(main, true) },
      { type: "group", key: "admin", label: t("nav.groupAdmin"), children: toMenu(admin, true) },
    ];
  };

  const brand = (
    <span className="truncate text-sm font-semibold tracking-wide text-foreground">
      LAVIAN <span className="text-primary">CRM</span>
    </span>
  );
  const logo = (
    <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ring-1 ring-border">
      <Logo className="size-7" />
    </span>
  );

  return (
    <Layout className="min-h-svh">
      <Layout.Sider
        collapsed={collapsed}
        trigger={null}
        width={240}
        collapsedWidth={64}
        className="sticky! top-0 h-svh border-r border-border max-lg:hidden!"
      >
        <div className="flex h-full flex-col">
          <Link href="/" prefetch={false} className="flex h-14 shrink-0 items-center gap-2.5 px-4">
            {logo}
            {!collapsed && brand}
          </Link>
          <Menu
            mode="inline"
            inlineCollapsed={collapsed}
            selectedKeys={selectedKeys}
            openKeys={collapsed ? popupKeys : openKeys}
            onOpenChange={collapsed ? setPopupKeys : setOpenKeys}
            items={menuItems(collapsed)}
            className="min-h-0 flex-1 overflow-y-auto border-0! py-2"
          />
        </div>
      </Layout.Sider>

      <Layout className="min-w-0">
        {/* Desktop: header — trái nút thu gọn sidebar, phải chuông thông báo + tài khoản. */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-border bg-card/90 px-3 backdrop-blur max-lg:hidden">
          <Button
            type="text"
            aria-label={t("nav.toggleSidebar")}
            title={t("nav.toggleSidebar")}
            icon={collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            onClick={toggle}
          />
          <div className="ms-auto flex items-center gap-1">
            <NotificationBell state={notifications} />
            <AccountMenu userName={userName} avatarUrl={avatarUrl} onProfile={openProfile} />
          </div>
        </header>

        {/* Điện thoại: thanh trên kiểu app — logo + tên, chuông, avatar mở Menu. */}
        <header className="sticky top-0 z-30 border-b border-border bg-card/90 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
          <div className="flex h-13 items-center gap-2.5 px-4">
            <Link href="/" prefetch={false} className="flex min-w-0 items-center gap-2.5">
              {logo}
              {brand}
            </Link>
            <span className="ms-auto">
              <NotificationBell state={notifications} />
            </span>
            <button
              type="button"
              aria-label={t("common.account")}
              onClick={() => setSheetOpen(true)}
              className="flex size-10 items-center justify-center rounded-full active:bg-muted"
            >
              <UserAvatar src={avatarUrl} size={30} />
            </button>
          </div>
        </header>

        {/* Chừa chỗ cho thanh tab dưới trên điện thoại. */}
        <Layout.Content className="flex flex-col max-lg:pb-[calc(4rem+env(safe-area-inset-bottom))]">
          <PermissionsProvider value={permissions}>
            <CurrentUserProvider value={userId}>{children}</CurrentUserProvider>
          </PermissionsProvider>
        </Layout.Content>
      </Layout>

      <BottomTabs
        items={tabs}
        pathname={pathname}
        menuActive={sheetOpen || sheetGroups.some((g) => g.items.some((i) => i.href === selected))}
        onMenu={() => setSheetOpen(true)}
      />
      <MenuSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        groups={sheetGroups}
        pathname={pathname}
        userName={userName}
        avatarUrl={avatarUrl}
        onProfile={openProfile}
      />
      <ProfileDialog
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        userName={userName}
        avatarUrl={avatarUrl}
      />
    </Layout>
  );
}

/** Thanh tab dưới (điện thoại + tablet dọc): các trang chính + Menu. Chạm bằng ngón cái. */
function BottomTabs({
  items,
  pathname,
  menuActive,
  onMenu,
}: {
  items: readonly NavLink[];
  pathname: string;
  menuActive: boolean;
  onMenu: () => void;
}) {
  const t = useTranslations("nav");
  const tab = (active: boolean, Icon: typeof Users, label: string) => (
    <>
      <span
        className={cn(
          "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
          active && "bg-primary/12",
        )}
      >
        <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
      </span>
      <span className={cn("text-[11px] leading-none", active && "font-semibold")}>{label}</span>
    </>
  );
  const cls = (active: boolean) =>
    cn(
      "flex flex-1 flex-col items-center justify-center gap-1 select-none transition-colors",
      active ? "text-primary" : "text-muted-foreground active:text-foreground",
    );

  return (
    <nav
      aria-label="Menu"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="flex h-16 items-stretch">
        {items.map(({ key, href, icon }) => {
          const active = !menuActive && pathname.startsWith(href);
          return (
            <Link key={href} href={href} prefetch={false} aria-current={active ? "page" : undefined} className={cls(active)}>
              {tab(active, icon, t(key))}
            </Link>
          );
        })}
        <button type="button" onClick={onMenu} className={cls(menuActive)}>
          {tab(menuActive, LayoutGrid, t("more"))}
        </button>
      </div>
    </nav>
  );
}

/** Bottom sheet "Menu" (điện thoại): các trang còn lại theo nhóm + tài khoản, giao diện tối, ngôn ngữ, đăng xuất. */
function MenuSheet({
  open,
  onClose,
  groups,
  pathname,
  userName,
  avatarUrl,
  onProfile,
}: {
  open: boolean;
  onClose: () => void;
  groups: { label: string; items: readonly NavLink[] }[];
  pathname: string;
  onProfile: () => void;
} & Account) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const { isDark, setDark } = useDarkMode();
  const { pending, switchTo } = useSwitchLocale();
  const confirmSignOut = useSignOut();

  return (
    <Drawer
      open={open}
      onClose={onClose}
      placement="bottom"
      size="auto"
      closable={false}
      rootClassName="lg:hidden"
      classNames={{ section: "rounded-t-2xl", body: "p-0!" }}
    >
      <div className="flex flex-col gap-4 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <span className="mx-auto h-1 w-10 rounded-full bg-border" aria-hidden />

        <div className="flex items-center gap-3">
          <UserAvatar src={avatarUrl} size={44} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{userName}</p>
            <p className="text-xs text-muted-foreground">{t("common.account")}</p>
          </div>
        </div>

        {groups.map(({ label, items }) => (
          <div key={label} className="flex flex-col gap-2">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <div className="grid grid-cols-3 gap-2">
              {items.map(({ key, href, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    prefetch={false}
                    onClick={onClose}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-medium transition-colors active:bg-muted",
                      active ? "border-primary bg-primary/8 text-primary" : "border-border text-foreground",
                    )}
                  >
                    <Icon className="size-5" />
                    {t(`nav.${key}`)}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        <div className="surface divide-y divide-border">
          <button
            type="button"
            onClick={() => {
              onClose();
              onProfile();
            }}
            className="flex min-h-12 w-full items-center gap-3 px-3 text-left active:bg-muted"
          >
            <UserPen className="size-4 text-muted-foreground" />
            <span className="flex-1 text-sm">{t("auth.myProfile")}</span>
          </button>
          <label className="flex min-h-12 items-center gap-3 px-3">
            <Moon className="size-4 text-muted-foreground" />
            <span className="flex-1 text-sm">{t("common.darkMode")}</span>
            <Switch checked={isDark} onChange={setDark} />
          </label>
          <div className="flex min-h-12 items-center gap-3 px-3 py-2">
            <Languages className="size-4 text-muted-foreground" />
            <span className="flex-1 text-sm">{t("common.language")}</span>
            <Segmented
              size="small"
              value={locale}
              disabled={pending}
              onChange={(v) => v !== locale && switchTo(v as Locale)}
              options={locales.map((l) => ({
                value: l,
                label: <span className="flex items-center gap-1.5 px-1"><LocaleFlag locale={l} />{l.toUpperCase()}</span>,
                title: localeLabels[l],
              }))}
            />
          </div>
        </div>

        <Button danger block size="large" icon={<LogOut className="size-4" />} onClick={confirmSignOut}>
          {t("auth.signOut")}
        </Button>
      </div>
    </Drawer>
  );
}

function useDarkMode() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = useMounted() && resolvedTheme === "dark";
  return { isDark, setDark: (dark: boolean) => setTheme(dark ? "dark" : "light") };
}

/**
 * Hỏi rồi đăng xuất. Sau khi huỷ phiên thì tải lại cứng `/login`: modal xác nhận
 * (sống ở root layout), menu và cache React Query của phiên cũ đều bị xoá.
 */
function useSignOut() {
  const t = useTranslations("auth");
  const confirm = useConfirm();
  return () =>
    confirm({
      title: t("signOutConfirmTitle"),
      content: t("signOutConfirmBody"),
      okText: t("signOut"),
      cancelText: t("cancel"),
      onOk: async () => {
        await signOut();
        window.location.replace("/login");
        // Giữ nút OK loading tới khi trang mới thay thế (không đóng modal sớm).
        await new Promise(() => {});
      },
    });
}

/** Avatar + tên ở header (desktop) → menu: hồ sơ, giao diện tối, ngôn ngữ, đăng xuất. */
function AccountMenu({
  userName,
  avatarUrl,
  onProfile,
}: { onProfile: () => void } & Account) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const { isDark, setDark } = useDarkMode();
  const { pending, switchTo } = useSwitchLocale();
  const confirmSignOut = useSignOut();

  const items: MenuProps["items"] = [
    {
      key: "profile",
      icon: <UserPen className="size-4" />,
      label: t("auth.myProfile"),
    },
    {
      key: "theme",
      icon: <Moon className="size-4" />,
      label: (
        <span className="flex min-w-48 items-center justify-between gap-4">
          {t("common.darkMode")}
          <Switch size="small" checked={isDark} />
        </span>
      ),
    },
    {
      key: "lang",
      icon: <Languages className="size-4" />,
      label: t("common.language"),
      disabled: pending,
      children: locales.map((l) => ({
        key: `lang:${l}`,
        label: (
          <span className="flex min-w-36 items-center gap-2">
            <LocaleFlag locale={l} />
            {localeLabels[l]}
            {l === locale && <Check className="ml-auto size-4 text-primary" />}
          </span>
        ),
      })),
    },
    { type: "divider" },
    {
      key: "signout",
      danger: true,
      icon: <LogOut className="size-4" />,
      label: t("auth.signOut"),
    },
  ];

  const onClick: MenuProps["onClick"] = ({ key }) => {
    if (key === "profile") onProfile();
    else if (key === "theme") setDark(!isDark);
    else if (key.startsWith("lang:")) {
      const next = key.slice(5) as Locale;
      if (next !== locale) switchTo(next);
    } else if (key === "signout") confirmSignOut();
  };

  return (
    <Dropdown trigger={["click"]} placement="bottomRight" menu={{ items, onClick }}>
      <button
        type="button"
        aria-label={t("common.account")}
        title={userName}
        className="flex max-w-56 items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-muted"
      >
        <UserAvatar src={avatarUrl} size={26} />
        <span className="min-w-0 truncate text-sm font-medium">{userName}</span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
      </button>
    </Dropdown>
  );
}
