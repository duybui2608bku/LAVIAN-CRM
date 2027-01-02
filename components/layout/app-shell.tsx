"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Button, Drawer, Dropdown, Layout, Menu, Segmented, Switch, type MenuProps } from "antd";
import {
  Sparkles,
  Star,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CalendarRange,
  ClipboardCheck,
  ChartColumn,
  Check,
  ChevronDown,
  Gauge,
  Headset,
  CreditCard,
  FileSpreadsheet,
  Inbox,
  Landmark,
  ReceiptText,
  Languages,
  LayoutGrid,
  LockKeyhole,
  LogOut,
  Megaphone,
  MessageSquareText,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Handshake,
  HeartHandshake,
  TrendingUp,
  Trophy,
  UserCog,
  UserPen,
  Users,
  Wallet,
  TicketPercent,
} from "lucide-react";

import { useConfirm } from "@/components/common/confirm-action";
import { CurrencyProvider } from "@/components/common/currency";
import { useSwitchLocale } from "@/components/common/language-switcher";
import { SheetDataProvider, useSheetData } from "@/components/common/sheet-data";
import { SHEET_ENABLED } from "@/lib/sheet-data";
import { LocaleFlag } from "@/components/common/locale-flag";
import { UserAvatar } from "@/components/common/user-avatar";
import { AssistantWidget } from "@/components/layout/assistant";
import { CurrencySelect } from "@/components/layout/currency-select";
import { LinkPending } from "@/components/layout/link-pending";
import { Logo } from "@/components/layout/logo";
import { NotificationBell, useNotifications } from "@/components/layout/notification-bell";
import { ProfileDialog } from "@/components/layout/profile-dialog";
import { WeatherButton } from "@/components/layout/weather-button";
import { CurrentUserProvider, PermissionsProvider } from "@/components/common/permissions";
import { useIsTouch } from "@/hooks/use-is-mobile";
import { useMounted } from "@/hooks/use-mounted";
import { localeLabels, locales, type Locale } from "@/i18n/config";
import { signOut } from "@/lib/actions/auth";
import type { Money } from "@/lib/currency";
import type { MenuItem, MenuLink } from "@/lib/menu";
import type { Permission } from "@/lib/permissions";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

// Cookie giữ trạng thái thu gọn qua lần tải lại (layout server đọc lại → không nháy).
const COLLAPSE_COOKIE = "sidebar_state";

// Icon theo khoá mục menu (cây menu + luật hiện: lib/menu.ts).
const ICONS: Record<string, typeof Users> = {
  customers: Users,
  potential: Sparkles,
  bookings: CalendarCheck,
  smaxReport: Inbox,
  appointments: CalendarDays,
  cards: CreditCard,
  referrals: Handshake,
  tour: Wallet,
  upsells: TrendingUp,
  care: HeartHandshake,
  documents: BookOpen,
  leave: CalendarOff,
  leaveCalendar: CalendarRange,
  leaveApprovals: ClipboardCheck,
  feedback: MessageSquareText,
  reports: ChartColumn,
  finance: Landmark,
  expenses: ReceiptText,
  performance: Gauge,
  telesales: Headset,
  salesReport: Trophy,
  masterReport: Sparkles,
  marketing: Megaphone,
  ratings: Star,
  users: UserCog,
  permissions: LockKeyhole,
  services: Briefcase,
  vouchers: TicketPercent,
};

// Tab dưới điện thoại: 3 trang đầu theo thứ tự này (thiếu quyền thì lấy trang kế tiếp trong menu).
const TAB_KEYS: readonly string[] = ["customers", "care", "appointments", "cards", "tour"];

// Trải cây thành danh sách trang (cha có trang riêng + các con): sidebar thu gọn, sheet điện thoại, tìm mục đang chọn.
const flatten = (items: readonly MenuItem[]): MenuLink[] => items.flatMap((i) => [...(i.group ? [] : [i]), ...i.children]);

type Account = { userName?: string; avatarUrl?: string | null };

/**
 * Khung app. Desktop + tablet ngang (≥ lg): sidebar kiểu Linear/Attio (logo, menu chia nhóm) + header (thu gọn sidebar, loại tiền, thời tiết, chuông, tài khoản).
 * Điện thoại + tablet dọc (< lg, 1024px): như app — thanh trên (logo + loại tiền + thời tiết + chuông + avatar), thanh tab dưới (3 trang chính + Menu),
 * "Menu" mở bottom sheet chứa mọi trang còn lại (kể cả trang con, chia nhóm như desktop) + tài khoản.
 */
export function AppShell({
  defaultCollapsed,
  showSheet,
  money,
  menu: { main, admin },
  permissions,
  userId,
  userName,
  avatarUrl,
  askData,
  children,
}: {
  defaultCollapsed: boolean;
  /** Cookie "Hiện dữ liệu sheet cũ" (layout server đọc). */
  showSheet: boolean;
  /** Loại tiền đang chọn + tỷ giá (`getMoney`, layout server đọc). */
  money: Money;
  /** Menu đã lọc theo vai trò (`visibleMenu`, layout server tính). */
  menu: { main: MenuItem[]; admin: MenuItem[] };
  permissions: Permission[];
  userId: string | null;
  /** Hỏi được số liệu ở Trợ lý CRM (`canAskData`). */
  askData: boolean;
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

  const all: readonly MenuItem[] = [...main, ...admin];
  const pages = flatten(all);
  // Điện thoại: tối đa 3 tab dưới; "Menu" chứa MỌI trang được phép (trải phẳng) chưa là tab dưới.
  const tabs = [...new Set([...pages.filter((i) => TAB_KEYS.includes(i.key)), ...pages])].slice(0, 3);
  const sheetGroups = [
    // Không phải quản trị viên: 1 danh sách, không cần tên nhóm.
    { label: admin.length ? t("nav.groupMain") : "", items: flatten(main) },
    { label: t("nav.groupAdmin"), items: flatten(admin) },
  ]
    .map((g) => ({ ...g, items: g.items.filter((i) => !tabs.some((tab) => tab.href === i.href)) }))
    .filter((g) => g.items.length);
  // Khớp dài nhất: /users/permissions chọn "Phân quyền", không phải "Danh sách".
  const selected =
    pages
      .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? pathname;
  const icon = (key: string) => { const Icon = ICONS[key]; return <Icon className="size-4" />; };
  const link = ({ key, href, label }: MenuLink) => ({
    key: href,
    icon: icon(key),
    label: <Link href={href} prefetch={false}>{t(`nav.${label ?? key}`)}<LinkPending /></Link>,
  });
  // Mở rộng: cha rồi các con thụt lề (`.nav-child` ở globals.css).
  // Thu gọn: chỉ icon cha; cha có con → submenu, rê chuột hiện popup gồm trang cha + các con.
  const toMenu = (items: readonly MenuItem[], tree: boolean): NonNullable<MenuProps["items"]> =>
    tree
      ? items.flatMap((i) => [
          // Cha-nhóm trùng href với con đầu → key riêng (Menu cần key duy nhất).
          { ...link(i), key: i.group ? `group:${i.key}` : i.href },
          ...i.children.map((c) => ({ ...link(c), className: "nav-child" })),
        ])
      : items.map((i) => {
          if (!i.children.length) return link(i);
          return {
            key: `sub:${i.key}`,
            icon: icon(i.key),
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
    <CurrencyProvider initial={money}>
    <SheetDataProvider initial={showSheet}>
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
              selectedKeys={[selected]}
              items={menuItems(collapsed)}
              className="min-h-0 flex-1 overflow-y-auto border-0! py-2"
            />
          </div>
        </Layout.Sider>

        <Layout className="min-w-0">
          {/* Desktop: header — trái nút thu gọn sidebar, phải loại tiền + thời tiết + chuông thông báo + tài khoản. */}
          <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-border bg-card/90 px-3 backdrop-blur max-lg:hidden">
            <Button
              type="text"
              aria-label={t("nav.toggleSidebar")}
              title={t("nav.toggleSidebar")}
              icon={collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
              onClick={toggle}
            />
            <div className="ms-auto flex items-center gap-1">
              <CurrencySelect />
              <WeatherButton />
              <NotificationBell state={notifications} />
              <AccountMenu userName={userName} avatarUrl={avatarUrl} onProfile={openProfile} />
            </div>
          </header>

          {/* Điện thoại: thanh trên kiểu app — logo + tên, loại tiền, thời tiết, chuông, avatar mở Menu. */}
          <header className="sticky top-0 z-30 border-b border-border bg-card/90 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
            <div className="flex h-13 items-center gap-2.5 px-4">
              <Link href="/" prefetch={false} className="flex min-w-0 items-center gap-2.5 overflow-hidden">
                {logo}
                {/* Điện thoại: nhường chỗ cho ô chọn loại tiền. */}
                <span className="flex min-w-0 max-sm:hidden">{brand}</span>
              </Link>
              <span className="ms-auto flex items-center gap-1">
                <CurrencySelect />
                <WeatherButton />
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
          selected={selected}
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
        <AssistantWidget pages={pages.map((p) => p.key)} name={userName} data={askData} />
        <ProfileDialog
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          userName={userName}
          avatarUrl={avatarUrl}
        />
      </Layout>
    </SheetDataProvider>
    </CurrencyProvider>
  );
}

/** Thanh tab dưới (điện thoại + tablet dọc): các trang chính + Menu. Chạm bằng ngón cái. */
function BottomTabs({
  items,
  selected,
  menuActive,
  onMenu,
}: {
  items: readonly MenuLink[];
  /** href của mục đang chọn (khớp dài nhất) → chỉ 1 tab sáng. */
  selected: string;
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
      "relative flex flex-1 flex-col items-center justify-center gap-1 select-none transition-colors",
      active ? "text-primary" : "text-muted-foreground active:text-foreground",
    );

  return (
    <nav
      aria-label="Menu"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="flex h-16 items-stretch">
        {items.map(({ key, href, label }) => {
          const active = !menuActive && selected === href;
          return (
            <Link key={href} href={href} prefetch={false} aria-current={active ? "page" : undefined} className={cls(active)}>
              {tab(active, ICONS[key], t(label ?? key))}
              <LinkPending className="absolute top-2 right-[calc(50%-24px)] ms-0!" />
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
  groups: { label: string; items: readonly MenuLink[] }[];
  pathname: string;
  onProfile: () => void;
} & Account) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const { isDark, setDark } = useDarkMode();
  const sheet = useSheetData();
  const { pending, switchTo } = useSwitchLocale();
  const confirmSignOut = useSignOut();
  const shareReview = useShareReview();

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
            {label ? <p className="text-xs font-medium text-muted-foreground">{label}</p> : null}
            <div className="grid grid-cols-3 gap-2">
              {items.map(({ key, href, label: name }) => {
                const Icon = ICONS[key];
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
                    {t(`nav.${name ?? key}`)}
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
          <button type="button" onClick={() => void shareReview()} className="flex min-h-12 w-full items-center gap-3 px-3 text-left active:bg-muted">
            <Star className="size-4 text-muted-foreground" />
            <span className="flex-1 text-sm">{t("common.reviewLink")}</span>
          </button>
          <label className="flex min-h-12 items-center gap-3 px-3">
            <Moon className="size-4 text-muted-foreground" />
            <span className="flex-1 text-sm">{t("common.darkMode")}</span>
            <Switch checked={isDark} onChange={setDark} />
          </label>
          {SHEET_ENABLED && <label className="flex min-h-12 items-center gap-3 px-3">
            <FileSpreadsheet className="size-4 text-muted-foreground" />
            <span className="flex-1 text-sm">{t("common.showSheetData")}</span>
            <Switch checked={sheet.show} loading={sheet.pending} onChange={sheet.setShow} />
          </label>}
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

/** Gửi link /review cho khách: cảm ứng mở bảng chia sẻ của máy, còn lại copy link. */
function useShareReview() {
  const t = useTranslations("common");
  const touch = useIsTouch();
  return async () => {
    const url = `${window.location.origin}/review`;
    try {
      if (touch && "share" in navigator) return await navigator.share({ url });
      await navigator.clipboard.writeText(url);
      toast.success(t("reviewLinkCopied"));
    } catch (e) {
      // Người dùng đóng bảng chia sẻ không phải lỗi; còn lại hiện link để copy tay.
      if ((e as Error).name !== "AbortError") toast.info(url);
    }
  };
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

/** Avatar + tên ở header (desktop) → menu: hồ sơ, link đánh giá, giao diện tối, ngôn ngữ, đăng xuất. */
function AccountMenu({
  userName,
  avatarUrl,
  onProfile,
}: { onProfile: () => void } & Account) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const { isDark, setDark } = useDarkMode();
  const sheet = useSheetData();
  const { pending, switchTo } = useSwitchLocale();
  const confirmSignOut = useSignOut();
  const shareReview = useShareReview();

  const items: MenuProps["items"] = [
    {
      key: "profile",
      icon: <UserPen className="size-4" />,
      label: t("auth.myProfile"),
    },
    {
      key: "review",
      icon: <Star className="size-4" />,
      label: t("common.reviewLink"),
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
    ...(SHEET_ENABLED ? [{
      // Dữ liệu nhập từ Google Sheet cũ: mặc định ẩn ở mọi danh sách / báo cáo (hồ sơ 360° luôn hiện).
      key: "sheet",
      icon: <FileSpreadsheet className="size-4" />,
      label: (
        <span className="flex min-w-48 items-center justify-between gap-4">
          {t("common.showSheetData")}
          <Switch size="small" checked={sheet.show} loading={sheet.pending} />
        </span>
      ),
    }] : []),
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
    else if (key === "review") void shareReview();
    else if (key === "theme") setDark(!isDark);
    else if (key === "sheet") sheet.setShow(!sheet.show);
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
