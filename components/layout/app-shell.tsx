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
  Inbox,
  Languages,
  LayoutGrid,
  LockKeyhole,
  LogOut,
  Megaphone,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  HeartHandshake,
  TrendingUp,
  UserCog,
  UserPen,
  UsersRound,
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
import type { Permission } from "@/lib/permissions";
import { REMINDERS_ENABLED } from "@/lib/reminders";
import { cn } from "@/lib/utils";

// Cookie giữ trạng thái thu gọn qua lần tải lại (layout server đọc lại → không nháy).
const COLLAPSE_COOKIE = "sidebar_state";

// Chỉ giữ mục có trang thật. Thêm dần khi dựng tính năng.
const ITEMS = [
  {
    // Mục cha có `perm` = có trang riêng: bấm thẳng vào cha mở /customers (không còn mục con "Danh sách").
    key: "customers",
    href: "/customers",
    icon: Users,
    perm: "customers.view",
    children: [
      { key: "potential", href: "/customers/potential", icon: Sparkles, perm: "customers.view" },
      { key: "bookings", href: "/customers/bookings", icon: CalendarCheck, perm: "customers.view" },
      { key: "reminders", href: "/customers/reminders", icon: BellRing, perm: "customers.view" },
      { key: "smaxReport", href: "/customers/smax-report", icon: Inbox, perm: "customers.view" },
    ],
  },
  // Chăm sóc khách hàng: 1 mục (hiện chỉ có trang Thẻ liệu trình) — quyền care.view theo key.
  { key: "care", href: "/care/cards", icon: HeartHandshake },
  { key: "appointments", href: "/appointments", icon: CalendarDays },
  { key: "cards", href: "/cards", icon: CreditCard },
  { key: "tour", href: "/tour", icon: Wallet },
  // Lịch sử upsale: ai bán thêm được (Sales cards.edit / Master tour.upsell) — không thuộc module nào (proxy không chặn).
  { key: "upsells", href: "/upsells", icon: TrendingUp },
  { key: "documents", href: "/documents", icon: BookOpen },
] as const;

const ADMIN_ITEMS = [
  {
    // Bấm thẳng vào cha mở /reports; con: Leader Telesales.
    key: "reports",
    href: "/reports",
    icon: ChartColumn,
    perm: "reports.view",
    children: [{ key: "telesales", href: "/reports/telesales", icon: Headset, perm: "telesales.view" }],
  },
  { key: "marketing", href: "/marketing", icon: Megaphone },
  {
    key: "users",
    href: "/users",
    icon: UserCog,
    children: [
      { key: "usersList", href: "/users", icon: UsersRound },
      { key: "permissions", href: "/users/permissions", icon: LockKeyhole },
    ],
  },
  { key: "services", href: "/services", icon: Briefcase },
] as const;

type NavLink = { key: string; href: string; icon: typeof Users; perm?: Permission };
/** `page`: mục cha có trang riêng (bấm vào cha là mở `href`) — tính trong `visible()` theo `perm` của cha. */
type NavItem = NavLink | (NavLink & { children: readonly NavLink[]; page?: boolean });

// Mục có menu con → trải thành trang của cha (nếu có) + các trang con (sheet điện thoại, tìm mục đang chọn).
const flatten = (items: readonly NavItem[]): NavLink[] =>
  items.flatMap<NavLink>((i) =>
    "children" in i ? [...(i.page ? [{ key: i.key, href: i.href, icon: i.icon }] : []), ...i.children] : [i],
  );

type Account = { userName?: string; avatarUrl?: string | null };

/**
 * Khung app. Desktop (≥ md): sidebar kiểu Linear/Attio (logo, menu chia nhóm) + header (thu gọn sidebar, chuông, tài khoản).
 * Điện thoại: như app — thanh trên (logo + chuông + avatar), thanh tab dưới (3 trang chính + Menu),
 * "Menu" mở bottom sheet chứa mọi trang còn lại (kể cả trang con, chia nhóm như desktop) + tài khoản.
 */
export function AppShell({
  defaultCollapsed,
  isAdmin,
  permissions,
  userId,
  userName,
  avatarUrl,
  children,
}: {
  defaultCollapsed: boolean;
  isAdmin: boolean;
  permissions: Permission[];
  userId: string | null;
  children: React.ReactNode;
} & Account) {
  const t = useTranslations();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const openProfile = () => setProfileOpen(true);
  const notifications = useNotifications(userId);

  const toggle = () => {
    setCollapsed(!collapsed);
    document.cookie = `${COLLAPSE_COOKIE}=${collapsed}; path=/; max-age=31536000`;
  };

  // Menu theo quyền "<module>.view" (proxy.ts chặn route tương ứng); /users chỉ admin.
  // Menu cha: giữ menu con được phép (con có `perm` riêng), hết con thì ẩn; href cha = con đầu tiên
  // (tab dưới điện thoại bấm vào cha).
  const visible = (items: readonly NavItem[]): NavItem[] =>
    items.flatMap<NavItem>((i) => {
      if (i.key === "users") return isAdmin ? [i] : [];
      // Tài liệu: mọi user — RLS lọc theo bộ phận ở từng tài liệu.
      if (i.key === "documents") return [i];
      if (i.key === "upsells") return isAdmin || permissions.includes("cards.edit") || permissions.includes("tour.upsell") ? [i] : [];
      if (!("children" in i)) return permissions.includes(`${i.key}.view` as Permission) ? [i] : [];
      const kids = i.children.filter(
        (c) => (REMINDERS_ENABLED || c.key !== "reminders") && (!c.perm || permissions.includes(c.perm)),
      );
      // Cha có trang riêng mà user có quyền → giữ href cha; không thì cha chỉ là nhóm, href = con đầu tiên.
      const page = "perm" in i && !!i.perm && permissions.includes(i.perm);
      if (page) return [{ ...i, page, children: kids }];
      return kids.length ? [{ ...i, page, href: kids[0].href, children: kids }] : [];
    });
  const main = visible(ITEMS);
  const admin = visible(ADMIN_ITEMS);
  const all: readonly NavItem[] = [...main, ...admin];
  // Điện thoại: tối đa 3 tab dưới; "Menu" chứa MỌI trang được phép (trang con trải phẳng) chưa là tab dưới.
  const tabs = all.slice(0, 3);
  const sheetGroups = [
    { label: t("nav.groupMain"), items: flatten(main) },
    { label: t("nav.groupAdmin"), items: flatten(admin) },
  ]
    .map((g) => ({ ...g, items: g.items.filter((i) => !tabs.some((tab) => tab.href === i.href)) }))
    .filter((g) => g.items.length);
  // Khớp dài nhất: /users/permissions chọn "Phân quyền", không phải "Danh sách".
  const selected =
    flatten(all)
      .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? pathname;
  const link = ({ key, href, icon: Icon }: NavLink) => ({
    key: href,
    icon: <Icon className="size-4" />,
    label: <Link href={href} prefetch={false}>{t(`nav.${key}`)}</Link>,
  });
  const toMenu = (items: readonly NavItem[]): NonNullable<MenuProps["items"]> =>
    items.map((i) =>
      "children" in i
        ? {
            key: `${i.href}:sub`,
            icon: <i.icon className="size-4" />,
            // Cha có trang riêng: tiêu đề là link (bấm vừa mở trang vừa bung menu con); đang ở trang đó → tô màu chọn.
            label: i.page ? (
              <Link href={i.href} prefetch={false} className={cn(pathname === i.href && "font-medium text-primary!")}>
                {t(`nav.${i.key}`)}
              </Link>
            ) : (
              t(`nav.${i.key}`)
            ),
            children: i.children.map(link),
          }
        : link(i),
    );

  const menuItems = (compact: boolean): MenuProps["items"] => {
    if (!main.length || !admin.length) return toMenu(all);
    // Thu gọn: tiêu đề nhóm không đọc được → thay bằng vạch ngăn.
    if (compact) return [...toMenu(main), { type: "divider" }, ...toMenu(admin)];
    return [
      { type: "group", key: "main", label: t("nav.groupMain"), children: toMenu(main) },
      { type: "group", key: "admin", label: t("nav.groupAdmin"), children: toMenu(admin) },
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
        className="sticky! top-0 h-svh border-r border-border max-md:hidden!"
      >
        <div className="flex h-full flex-col">
          <Link href="/" prefetch={false} className="flex h-14 shrink-0 items-center gap-2.5 px-4">
            {logo}
            {!collapsed && brand}
          </Link>
          {/* Thu gọn mà vẫn truyền defaultOpenKeys → antd bật sẵn popup menu con, che tiêu đề trang.
              Đổi `key` theo trạng thái thu gọn để mở rộng lại thì menu con của trang hiện tại vẫn bung. */}
          <Menu
            key={collapsed ? "collapsed" : "expanded"}
            mode="inline"
            inlineCollapsed={collapsed}
            selectedKeys={[selected]}
            defaultOpenKeys={collapsed ? [] : all
              .filter((i) => "children" in i && (pathname === i.href || i.children.some((c) => pathname === c.href || pathname.startsWith(`${c.href}/`))))
              .map((i) => `${i.href}:sub`)}
            items={menuItems(collapsed)}
            className="min-h-0 flex-1 overflow-y-auto border-0! py-2"
          />
        </div>
      </Layout.Sider>

      <Layout className="min-w-0">
        {/* Desktop: header — trái nút thu gọn sidebar, phải chuông thông báo + tài khoản. */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-border bg-card/90 px-3 backdrop-blur max-md:hidden">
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
        <header className="sticky top-0 z-30 border-b border-border bg-card/90 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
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
        <Layout.Content className="flex flex-col max-md:pb-[calc(4rem+env(safe-area-inset-bottom))]">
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

/** Thanh tab dưới (chỉ điện thoại): các trang chính + Menu. Chạm bằng ngón cái. */
function BottomTabs({
  items,
  pathname,
  menuActive,
  onMenu,
}: {
  items: readonly NavItem[];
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
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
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
      rootClassName="md:hidden"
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
