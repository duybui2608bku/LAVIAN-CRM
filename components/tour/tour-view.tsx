"use client";

import { useMemo, useState, useTransition } from "react";
import { Button, Empty, Select, type TableProps } from "antd";
import {
  CalendarClock, CheckCircle2, CircleDashed, ClipboardList, FileSpreadsheet, HandCoins, Hourglass, Printer, ReceiptText, Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { claimTour, confirmTour, deleteTour } from "@/app/(app)/tour/actions";
import { CardDrawer, CardPanel, toursOfCard, type CardMe } from "@/components/cards/card-drawer";
import { DASH, OpenIcon } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DateRangePicker } from "@/components/common/date-picker";
import { useConfirm } from "@/components/common/confirm-action";
import { DataTable } from "@/components/common/data-table";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { FilterTabs } from "@/components/common/filter-tabs";
import { NameButton, NamePhone } from "@/components/common/name-phone";
import { RowActions } from "@/components/common/row-actions";
import { StatCard } from "@/components/common/stat-card";
import { staffLabel, staffName, type StaffRef } from "@/components/common/user-avatar";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { runAction, kindText, TourDrawer, TourStatusTag, type TourMe } from "@/components/tour/tour-drawer";
import { groupByTechnician } from "@/components/tour/tour-data";
import { PhotoCountButton, TourPhotosModal } from "@/components/tour/tour-photos";
import { TourSlips } from "@/components/tour/tour-slips";
import { useMoney } from "@/hooks/use-money";
import { toVnd } from "@/lib/currency";
import { useRangeNav } from "@/hooks/use-range-nav";
import type { DateRange } from "@/lib/date-presets";
import { matchesNameOrPhone } from "@/lib/customers";
import { groupBy } from "@/lib/group-by";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { toast } from "@/lib/toast";
import { hhmm, latestMaster, tourBill, tourCommission, tourStatus, type TourStatus } from "@/lib/tours";
import type { Service } from "@/types/service";
import type { TreatmentCard } from "@/types/card";
import type { Tour } from "@/types/tour";
import { TECHNICIAN_DEPARTMENTS } from "@/types/user";

type Props = {
  me: TourMe;
  range: DateRange;
  tours: Tour[];
  pending: Tour[];
  services: Service[];
  staff: StaffRef[];
  cards: TreatmentCard[]; // thẻ của các tour trên trang (trống khi không có quyền xem / bán thêm)
  cardTours: Tour[]; // mọi tour của các thẻ đó (lộ trình trong drawer thẻ)
  cardMe: CardMe;
};

/** Menu Tour: KTV → danh sách thẻ (điện thoại); CSKH/admin → bảng. Bấm tour mở drawer chi tiết. */
export function TourView(props: Props) {
  const { range: shownRange, pending: loading, goRange } = useRangeNav("/tour", props.range);
  const [openId, setOpenId] = useState<string | null>(null);
  const [photosId, setPhotosId] = useState<string | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);
  const find = (id: string | null) => (id ? [...props.pending, ...props.tours].find((t) => t.id === id) : undefined);
  const open = find(openId);
  const openCard = props.cards.find((c) => c.id === cardId);
  const cardByItem = useMemo(() => new Map(props.cards.flatMap((c) => c.items.map((i) => [i.id, c] as const))), [props.cards]);
  const cardOf = (tour: Tour) => tour.card_item_id ? cardByItem.get(tour.card_item_id) : undefined;
  const openTourCard = open ? cardOf(open) : undefined;
  // Tên khách → hồ sơ 360° (chỉ CSKH/admin; Master không xem hồ sơ khách).
  const c360 = useCustomer360({ ids: [...props.pending, ...props.tours].map((t) => t.customer_id), staff: props.staff });
  // Master chỉ bán thêm ở thẻ có tour mình đã nhận (tour Chờ nhận → Xem thẻ chỉ xem). Server cũng chặn (addCardItems).
  const meFor = (card: TreatmentCard): CardMe => props.me.isTechnician && !props.cardTours.some((x) => x.technician_id === props.me.id
    && card.items.some((i) => i.id === x.card_item_id)) ? { ...props.cardMe, canUpsell: false } : props.cardMe;
  const shared = { ...props, onOpen: setOpenId, onPhotos: setPhotosId, shownRange, loading, goRange, cardOf, onOpenCard: setCardId,
    onProfile: props.me.isTechnician ? undefined : c360.open };

  return <Page>
    {props.me.isTechnician ? <TechnicianTours {...shared} /> : <TourTable {...shared} />}
    {/* Tour gắn thẻ: thẻ (DV + toàn bộ lộ trình tour) nằm luôn trong drawer tour — 1 drawer, không mở drawer thẻ riêng. */}
    {open ? <TourDrawer key={open.id} tour={open} me={props.me} services={props.services} staff={props.staff}
      onClose={() => setOpenId(null)}
      card={openTourCard ? <CardPanel card={openTourCard} tours={toursOfCard(openTourCard, props.cardTours)} services={props.services}
        staff={props.staff} me={meFor(openTourCard)} beside={520} journeyOpen /> : null} /> : null}
    <TourPhotosModal tour={find(photosId)} onClose={() => setPhotosId(null)} />
    {openCard ? <CardDrawer key={openCard.id} card={openCard} tours={toursOfCard(openCard, props.cardTours)} services={props.services}
      staff={props.staff} me={meFor(openCard)} journeyOpen onClose={() => setCardId(null)} /> : null}
    {c360.modal}
  </Page>;
}

type ViewProps = Props & {
  onOpen: (id: string) => void; onPhotos: (id: string) => void; goRange: (range: DateRange) => void;
  shownRange: DateRange; loading: boolean; // ngày vừa chọn (hiện ngay) + đang chờ dữ liệu của ngày đó
  cardOf: (tour: Tour) => TreatmentCard | undefined; onOpenCard: (cardId: string) => void;
  onProfile?: (customerId: string) => void; // mở hồ sơ 360° (Master: không có → tên chỉ là chữ)
};

/** Tên khách bấm được → hồ sơ 360° (không có `onProfile` → chỉ hiện tên). */
function ProfileName({ tour, onProfile }: { tour: Tour; onProfile?: (customerId: string) => void }) {
  const t = useTranslations("tour");
  if (!onProfile) return <span className="font-medium">{tour.customer?.full_name ?? "—"}</span>;
  return <NameButton label={t("openProfile")} onClick={() => onProfile(tour.customer_id)}>{tour.customer?.full_name ?? "—"}</NameButton>;
}

/** Ô Khách hàng: tên + SĐT, icon mở drawer tour canh phải (không có `onOpen` → không icon, vd tab Chờ nhận). */
function CustomerCell({ tour, onOpen, onProfile }: { tour: Tour; onOpen?: (id: string) => void; onProfile?: (customerId: string) => void }) {
  const t = useTranslations("tour");
  return <div className="flex items-center justify-between gap-1">
    <div className="min-w-0 flex-1"><NamePhone name={<ProfileName tour={tour} onProfile={onProfile} />} title={tour.customer?.full_name}
      phone={tour.customer?.phone} /></div>
    {onOpen ? <OpenIcon label={t("open")} onClick={() => onOpen(tour.id)} /> : null}
  </div>;
}

/** Mã thẻ liệu trình (cột Thẻ) — chỉ chữ; thẻ xem trong drawer tour (icon ô Khách hàng), điện thoại có nút Thẻ riêng. */
function CardCode({ card }: { card?: TreatmentCard }) {
  return card ? <span className="font-medium">{card.code}</span> : DASH;
}

function RangePicker({ range, goRange }: { range: DateRange; goRange: (r: DateRange) => void }) {
  return <DateRangePicker from={range.from} to={range.to} allowClear={false}
    onChange={goRange} />;
}

function useServiceLabel(services: Service[]) {
  return (id: string) => {
    const s = services.find((x) => x.id === id);
    return s ? s.name : "—";
  };
}

// ───────────────────────── KTV ─────────────────────────

/** KTV: điện thoại → danh sách thẻ, PC (≥ sm) → bảng. Lọc ngày: Tour của tôi qua URL, Chờ nhận lọc tại chỗ; tìm khách dùng chung 2 tab. */
function TechnicianTours({ me, shownRange, loading, tours, pending, services, staff, cardTours, onOpen, onPhotos, goRange, cardOf, onOpenCard, onProfile }: ViewProps) {
  const t = useTranslations("tour");
  const mobile = useIsMobile();
  const serviceLabel = useServiceLabel(services);
  const [tab, setTab] = useState<"pending" | "mine">(pending.length ? "pending" : "mine");
  const [claiming, setClaiming] = useState<string | null>(null);
  const [, start] = useTransition();
  const [search, setSearch] = useState("");
  // Lọc ngày tab Chờ nhận: lọc tại chỗ (tour chờ nhận đã tải mọi ngày), trống = tất cả.
  const [pendingRange, setPendingRange] = useState({ from: "", to: "" });
  const source = tab === "pending"
    ? pending.filter((r) => (!pendingRange.from || r.tour_date >= pendingRange.from) && (!pendingRange.to || r.tour_date <= pendingRange.to))
    : tours;
  const shown = source.filter((r) => matchesNameOrPhone(r.customer?.full_name ?? "", r.customer?.phone ?? "", search));
  const items = tours;
  const unconfirmed = items.filter((r) => !r.confirmed_at).length;
  // Công Master (Làm mới 7%, Dặm 3%) — phần đã xác nhận là phần được tính lương.
  const total = items.reduce((n, r) => n + tourCommission(r), 0);
  const confirmedTotal = items.reduce((n, r) => n + (r.confirmed_at ? tourCommission(r) : 0), 0);
  const kindCell = (r: Tour) => kindText(t, r);
  // Tour lần 2+ của thẻ: Master đã làm buổi gần nhất trước đó (để Master quen khách nhận tiếp).
  const toursByCard = groupBy(cardTours, (x) => cardOf(x)?.id);
  const prevMaster = (tour: Tour, card?: TreatmentCard) =>
    card ? latestMaster((toursByCard.get(card.id) ?? []).filter((x) => x.id !== tour.id)) : null;

  const claim = (id: string) => {
    setClaiming(id);
    start(async () => {
      if (await runAction(claimTour(id), t("claimed"), t("saveError"))) { setTab("mine"); onOpen(id); }
      setClaiming(null);
    });
  };

  const claimButton = (tour: Tour, size: "small" | "middle") => me.canEdit
    ? <Button type="primary" size={size} block={size === "middle"} loading={claiming === tour.id} disabled={!!claiming}
      onClick={(e) => { e.stopPropagation(); claim(tour.id); }}>{t("claim")}</Button> : null;

  const baseColumns: TableProps<Tour>["columns"] = [
    { title: t("date"), width: 110, render: (_, r) => <TourWhen tour={r} /> },
    { title: t("customer"), width: 220, render: (_, r) => <CustomerCell tour={r} onOpen={tab === "mine" ? onOpen : undefined} onProfile={onProfile} /> },
    { title: t("card"), width: 130, render: (_, r) => <CardCode card={cardOf(r)} /> },
    { title: t("service"), width: 180, render: (_, r) => serviceLabel(r.service_id) },
    { title: t("kind"), width: 110, render: (_, r) => kindCell(r) },
  ];
  const pendingColumns: TableProps<Tour>["columns"] = [
    ...baseColumns,
    { title: t("note"), render: (_, r) => r.notes.length
      ? <span className="line-clamp-2 whitespace-pre-wrap text-muted-foreground">{r.notes.at(-1)!.text}</span> : DASH },
    ...(me.canEdit ? [{ key: "claim", width: 120, align: "right" as const, render: (_: unknown, r: Tour) => claimButton(r, "small") }] : []),
  ];
  const mineColumns: TableProps<Tour>["columns"] = [
    ...baseColumns,
    { title: t("photos"), width: 90, render: (_, r) => <PhotoCountButton tour={r} onOpen={onPhotos} /> },
    { title: t("commission"), width: 140, align: "right", render: (_, r) => <Money idr={tourCommission(r)} /> },
    { title: t("status"), width: 140, render: (_, r) => <TourStatusTag tour={r} /> },
  ];

  return <>
    <FilterTabs value={tab} onChange={setTab} items={[
      { value: "pending", label: t("tabPending"), count: pending.length },
      { value: "mine", label: t("tabMine") },
    ]} />
    {tab === "mine" ? <>
      {/* 3 thẻ 1 hàng; điện thoại bỏ icon + chữ số tiền nhỏ lại cho vừa ô. Master xem tiền VND (quy đổi). */}
      <div className={`fade-load grid grid-cols-3 gap-2 sm:gap-3 ${loading ? "is-loading" : ""}`}>
        <StatCard label={t("count")} value={items.length} icon={mobile ? undefined : ClipboardList} />
        <StatCard label={t("status_claimed")} value={unconfirmed} icon={mobile ? undefined : CircleDashed} iconTone="info" />
        <StatCard label={t("commission")} value={<span className="text-sm sm:text-2xl">{toVnd(total)}</span>}
          icon={mobile ? undefined : HandCoins} iconTone="success"
          hint={t("confirmedAmount", { amount: toVnd(confirmedTotal) })} />
      </div>
    </> : null}
    <PageToolbar>
      {tab === "mine" ? <RangePicker range={shownRange} goRange={goRange} />
        : <DateRangePicker from={pendingRange.from} to={pendingRange.to} onChange={setPendingRange} />}
      <SearchInput value={search} placeholder={t("search")} onChange={setSearch} />
    </PageToolbar>
    {!mobile ? <DataTable<Tour> columns={tab === "pending" ? pendingColumns : mineColumns} dataSource={shown} loading={loading && tab === "mine"} pageSize={50}
      empty={t(tab === "pending" ? "noPending" : "empty")} rowClassName="group" />
    : tab === "pending" ? <div className="flex flex-col gap-2">
      {shown.length ? shown.map((tour) => {
        const card = cardOf(tour);
        return <TourCardShell key={tour.id} card={card} onOpenCard={onOpenCard}>
          <TourCardBody tour={tour} service={serviceLabel(tour.service_id)} onProfile={onProfile} />
          {(() => { const id = prevMaster(tour, card); return id ? <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t("prevMaster")}</span>{staffName(staff, id)}</div> : null; })()}
          {tour.notes.length ? <p className="line-clamp-3 text-sm whitespace-pre-wrap text-muted-foreground">{tour.notes.at(-1)!.text}</p> : null}
          {me.canEdit ? <CardActionsRow>{claimButton(tour, "middle")}</CardActionsRow> : null}
        </TourCardShell>;
      }) : <div className="surface py-10"><Empty description={t("noPending")} /></div>}
    </div> : <div className={`fade-load flex flex-col gap-2 ${loading ? "is-loading" : ""}`}>
      {shown.length ? shown.map((tour) => {
        const card = cardOf(tour);
        return <TourCardShell key={tour.id} card={card} onOpenCard={onOpenCard}>
          <TourCardBody tour={tour} service={serviceLabel(tour.service_id)} onProfile={onProfile} />
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-3">
              {kindCell(tour)}
              <PhotoCountButton tour={tour} onOpen={onPhotos} />
            </span>
            <span className="text-right">
              <span className="text-xs text-muted-foreground">{t("commission")} </span>
              <Money idr={tourCommission(tour)} strong />
            </span>
          </div>
          <CardActionsRow>
            <Button icon={<ClipboardList className="size-4" />} onClick={(e) => { e.stopPropagation(); onOpen(tour.id); }}>{t("tourDetail")}</Button>
          </CardActionsRow>
        </TourCardShell>;
      }) : <div className="surface py-10"><Empty description={t("empty")} /></div>}
    </div>}
  </>;
}

/** Tiền của Master: chỉ VND (quy đổi từ Rupiah). */
function Money({ idr, strong }: { idr: number; strong?: boolean }) {
  return <span className={`tabular-nums ${strong ? "font-semibold" : ""}`}>{toVnd(idr)}</span>;
}

/** Ô ngày tour: giờ nhỏ màu phụ trên (nếu có), ngày dưới — cùng kiểu DateTimeCell. */
function TourWhen({ tour }: { tour: Pick<Tour, "tour_date" | "tour_time"> }) {
  const time = hhmm(tour.tour_time);
  return <div className="leading-tight tabular-nums">
    {time ? <div className="text-xs text-muted-foreground">{time}</div> : null}
    <div>{dayjs(tour.tour_date).format("DD/MM/YYYY")}</div>
  </div>;
}

/** Thẻ tour điện thoại: tên · 4 số cuối SĐT (phân biệt khách trùng tên) + trạng thái, ngày · dịch vụ. */
function TourCardBody({ tour, service, onProfile }: { tour: Tour; service: string; onProfile?: (customerId: string) => void }) {
  const tail = (tour.customer?.phone ?? "").replace(/\D/g, "").slice(-4);
  return <div className="flex items-start justify-between gap-2">
    <div className="min-w-0">
      <p className="truncate"><ProfileName tour={tour} onProfile={onProfile} />
        {tail ? <span className="text-muted-foreground tabular-nums"> · {tail}</span> : null}</p>
      <p className="text-sm text-muted-foreground">
        {[dayjs(tour.tour_date).format("DD/MM/YYYY"), hhmm(tour.tour_time)].filter(Boolean).join(" ")} · {service}
      </p>
    </div>
    <TourStatusTag tour={tour} />
  </div>;
}

/** Khung thẻ tour điện thoại: có thẻ liệu trình → bấm cả khung để xem thẻ (xem / bán thêm DV). Nút bên trong tự chặn lan sự kiện. */
function TourCardShell({ card, onOpenCard, children }: { card?: TreatmentCard; onOpenCard: (cardId: string) => void; children: React.ReactNode }) {
  const t = useTranslations("tour");
  const open = card ? () => onOpenCard(card.id) : undefined;
  return <div className={`surface flex flex-col gap-3 p-3 ${open ? "cursor-pointer active:bg-muted" : ""}`}
    {...(open ? {
      role: "button", tabIndex: 0, "aria-label": t("openCard", { code: card!.code }), onClick: open,
      onKeyDown: (e: React.KeyboardEvent) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(); } },
    } : {})}>
    {children}
  </div>;
}

/** Hàng nút cuối thẻ tour điện thoại: cách thân bằng đường kẻ; 2 nút chia đôi hàng, 1 nút thì rộng cả hàng. */
function CardActionsRow({ children }: { children: React.ReactNode }) {
  return <div className="grid auto-cols-fr grid-flow-col gap-2 border-t border-border pt-3 [&>.ant-btn]:w-full">{children}</div>;
}

// ───────────────────────── CSKH / admin ─────────────────────────

function TourTable({ me, range, shownRange, loading, tours, services, staff, onOpen, onPhotos, goRange, cardOf, onProfile }: ViewProps) {
  const fmtMoney = useMoney();
  const t = useTranslations("tour");
  const confirm = useConfirm();
  const serviceLabel = useServiceLabel(services);
  const [status, setStatus] = useState("");
  const [technician, setTechnician] = useState("");
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);
  const technicians = staff.filter((s) => TECHNICIAN_DEPARTMENTS.includes(s.department ?? ""));

  const all = tours;
  const items = all.filter((r) => (!status || tourStatus(r) === status)
    && (!technician || r.technician_id === technician)
    && matchesNameOrPhone(r.customer?.full_name ?? "", r.customer?.phone ?? "", search));
  // Tour dự kiến (lộ trình tự sinh, chưa chốt lịch) không tính tiền / Excel / phiếu.
  const real = items.filter((r) => !r.planned);
  const groups = me.isAdmin ? groupByTechnician(real, staff) : [];
  const count = (s: TourStatus) => all.filter((r) => tourStatus(r) === s).length;
  const total = real.reduce((n, r) => n + (tourBill(r) ?? 0), 0);
  const commission = real.reduce((n, r) => n + tourCommission(r), 0);
  const failed = t("saveError");

  const exportExcel = async () => {
    setExporting(true);
    try {
      const { downloadTourExcel } = await import("@/components/tour/tour-export");
      await downloadTourExcel(groups, range, {
        technician: t("technician"), date: t("date"), customer: t("customer"), service: t("kind"),
        bill: t("bill"), commission: t("commission"), subtotal: t("subtotal"), total: t("grandTotal"),
        detail: (row) => kindText(t, row),
      });
    } catch {
      toast.error(t("exportFailed"));
    } finally {
      setExporting(false);
    }
  };

  const columns: TableProps<Tour>["columns"] = [
    { title: t("date"), width: 110, render: (_, r) => <TourWhen tour={r} /> },
    { title: t("customer"), width: 220, render: (_, r) => <CustomerCell tour={r} onOpen={onOpen} onProfile={onProfile} /> },
    { title: t("card"), width: 130, render: (_, r) => <CardCode card={cardOf(r)} /> },
    { title: t("service"), width: 140, render: (_, r) => serviceLabel(r.service_id) },
    { title: t("kind"), width: 100, render: (_, r) => r.service_detail ? kindText(t, r) : DASH },
    { title: t("technician"), width: 170, render: (_, r) => staffName(staff, r.technician_id) },
    { title: t("photos"), width: 90, render: (_, r) => <PhotoCountButton tour={r} onOpen={onPhotos} /> },
    { title: t("bill"), width: 140, align: "right", render: (_, r) =>
      tourBill(r) == null ? DASH : <span className="tabular-nums">{fmtMoney(tourBill(r)!)}</span> },
    { title: t("commission"), width: 120, align: "right", render: (_, r) =>
      r.planned ? DASH : <span className="tabular-nums">{fmtMoney(tourCommission(r))}</span> },
    { title: t("status"), width: 140, render: (_, r) => <TourStatusTag tour={r} /> },
    { key: "actions", width: 56, align: "right", fixed: "right", render: (_, r) => <div onClick={(e) => e.stopPropagation()}>
      <RowActions label={t("actions")} items={[
        ...(me.isAdmin && tourStatus(r) === "claimed" ? [{ icon: <CheckCircle2 className="size-4" />, label: t("confirm"),
          onSelect: () => void runAction(confirmTour(r.id, true), t("confirmedToast"), failed) }] : []),
        ...(me.canDelete && !r.planned && (me.isAdmin || (r.created_by === me.id && !r.technician_id)) ? [{
          icon: <Trash2 className="size-4" />, label: t("remove"), danger: true, onSelect: () => confirm({
            title: t("removeTitle"), content: t("removeBody", { name: r.customer?.full_name ?? "" }),
            okText: t("remove"), cancelText: t("cancel"),
            onOk: () => runAction(deleteTour(r.id), t("removed"), failed),
          }),
        }] : []),
      ]} />
    </div> },
  ];

  return <>
    <PageHeader title={t("title")} actions={<>
      {me.isAdmin ? <>
        <Button icon={<FileSpreadsheet className="size-4" />} loading={exporting} disabled={!groups.length || loading} onClick={exportExcel}>
          {t("exportExcel")}
        </Button>
        <Button icon={<Printer className="size-4" />} disabled={!groups.length || loading} onClick={() => window.print()}>
          {t("exportSlip")}
        </Button>
      </> : null}
    </>} />
    <div className={`fade-load grid grid-cols-2 gap-3 lg:grid-cols-6 ${loading ? "is-loading" : ""}`}>
      <StatCard label={t("count")} value={all.length - count("planned")} icon={ClipboardList} />
      <StatCard label={t("status_planned")} value={count("planned")} icon={CalendarClock} iconTone="info" />
      <StatCard label={t("status_pending")} value={count("pending")} icon={Hourglass} iconTone="warning" />
      <StatCard label={t("status_claimed")} value={count("claimed")} icon={CircleDashed} iconTone="info" />
      <StatCard label={t("bill")} value={fmtMoney(total)} icon={ReceiptText} iconTone="primary" />
      <StatCard label={t("commission")} value={fmtMoney(commission)} icon={HandCoins} iconTone="success" />
    </div>
    <PageToolbar>
      <RangePicker range={shownRange} goRange={goRange} />
      <SearchInput value={search} placeholder={t("search")} onChange={setSearch} />
      <ClearableSelect value={status} ariaLabel={t("status")} placeholder={t("allStatuses")} onChange={setStatus}
        options={(["planned", "pending", "claimed", "confirmed"] as const).map((s) => ({ value: s, label: t(`status_${s}`) }))} />
      {/* Select thường (không ClearableSelect): cần tìm theo tên (`title`) — label là avatar + tên. */}
      <Select allowClear value={technician || undefined} aria-label={t("technician")} placeholder={t("allTechnicians")}
        onChange={(v?: string) => setTechnician(v ?? "")} showSearch={{ optionFilterProp: "title" }}
        options={technicians.map((s) => ({ value: s.id, title: s.user_name, label: staffLabel(s) }))} />
      <ClearFilters show={!!(search || status || technician)} onClick={() => { setSearch(""); setStatus(""); setTechnician(""); }} />
    </PageToolbar>
    <DataTable<Tour> columns={columns} dataSource={items} loading={loading} pageSize={50} empty={t("empty")} rowClassName="group" />
    {me.isAdmin ? <TourSlips groups={groups} range={range} /> : null}
  </>;
}
