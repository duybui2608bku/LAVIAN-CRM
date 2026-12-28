"use client";

import { useRef, useState, useTransition } from "react";
import { Button, Checkbox, Divider, Empty, Image, Input, InputNumber, Modal, Popover, Radio, Select } from "antd";
import { ChevronDown, ChevronUp, Handshake, ImagePlus, Plus, Printer, RotateCcw, Route, Trash2, TrendingUp, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import {
  addCardItems, addCardPayment, addCardPaymentImages, adoptSheetCard, cancelCard, createCardTours, deleteCardItem, deleteCardPayment, getCardHistory, refundCard, rejectCardRefund,
  updateCardItemSessions,
} from "@/app/(app)/cards/actions";
import { AuditHistory } from "@/components/cards/audit-history";
import { CardItemsDrawer } from "@/components/cards/card-items-drawer";
import { MoneyInput, RupiahTarget } from "@/components/common/money-input";
import { CardPrint } from "@/components/cards/card-print";
import { EditItemButton } from "@/components/cards/edit-item-button";
import { SplitPriceButton } from "@/components/cards/split-price-button";
import { DASH, StatusTag } from "@/components/common/cells";
import { ConfirmAction } from "@/components/common/confirm-action";
import { DatePicker, TimePicker } from "@/components/common/date-picker";
import { FormDrawer } from "@/components/common/form-drawer";
import { Section } from "@/components/common/section";
import { useServiceGroups } from "@/components/common/service-groups";
import { staffName, staffOptions, type StaffRef } from "@/components/common/user-avatar";
import { PhotoField, uploadPhotos } from "@/components/tour/photo-field";
import { runAction, kindText, TourDrawer, TourStatusTag, type TourMe } from "@/components/tour/tour-drawer";
import {
  CARD_PAYMENT_METHODS, cardMoney, cardRefundRange, cardStatus, extendsLaser, isTourable, journeyDue, paymentRange, suggestTourKind, TOUR_KINDS, tourKindDetail,
  type CardPaymentMethod, type TourKind,
} from "@/lib/cards";
import { useMoney } from "@/hooks/use-money";
import { formatRupiah } from "@/lib/currency";
import { normalizeError } from "@/lib/errors";
import { toast } from "@/lib/toast";
import { useIsMobile } from "@/hooks/use-is-mobile";
import type { CardItem, TreatmentCard } from "@/types/card";
import type { Service } from "@/types/service";
import type { Tour } from "@/types/tour";
import { SALES_DEPARTMENTS } from "@/types/user";

/**
 * canEdit = cards.edit; canCancel = cards.delete + admin; tour = quyền mở drawer tour (menu Tour).
 * canUpsell = thêm DV vào thẻ (cards.edit hoặc tour.upsell của Master); finance = có quyền cards.* → thấy tiền thu,
 * thanh toán, lịch sử, hoàn / huỷ / in. Master chỉ có tour.upsell: xem DV + lộ trình, bán thêm DV.
 */
export type CardMe = { id: string; isAdmin: boolean; canEdit: boolean; canCancel: boolean; canUpsell: boolean; finance: boolean; tour: TourMe };

const CARD_DRAWER_WIDTH = 600;

/** Số tour (buổi đã tạo, chưa xoá) theo dòng dịch vụ của thẻ — bỏ tour dự kiến (chưa chốt lịch). */
export const usageOf = (tours: Pick<Tour, "card_item_id" | "planned">[]) => {
  const n = new Map<string | null, number>();
  for (const t of tours) if (!t.planned) n.set(t.card_item_id, (n.get(t.card_item_id) ?? 0) + 1);
  return (itemId: string) => n.get(itemId) ?? 0;
};

/** `used` = `usageOf(tours)` — bảng tính 1 lần cho mọi dòng. */
export function CardStatusTag({ card, used }: { card: Parameters<typeof cardStatus>[0]; used: (itemId: string) => number }) {
  const t = useTranslations("cards");
  const status = cardStatus(card, used);
  return <StatusTag color={{ cancelled: "red", refunded: "orange", refundPending: "gold", done: "green", active: "blue", sheet: "purple" }[status]} label={t(`status.${status}`)} />;
}

/** Công nợ: dương = còn phải thu (cam), âm = phải hoàn khách (đỏ), 0 = "—". */
export function DueText({ due }: { due: number }) {
  const fmtMoney = useMoney();
  const t = useTranslations("cards");
  if (!due) return <span className="text-muted-foreground">—</span>;
  return due > 0
    ? <span className="font-medium text-warning tabular-nums">{fmtMoney(due)}</span>
    : <span className="font-medium text-destructive tabular-nums" title={t("refundOwed")}>− {fmtMoney(-due)}</span>;
}

/** Giá trị · Đã thu · Công nợ — dòng tổng cuối bảng dịch vụ (`CardServices`, subgrid): nhãn cột 1, số cột 2 = thẳng cột giá. */
/** `brief`: người không có quyền tiền thẻ (Master) — chỉ hiện Tổng DV − Voucher = Giá trị, không có voucher thì ẩn. */
function MoneyStats({ card, labelCols, brief }: { card: TreatmentCard; labelCols: 2 | 3; brief?: boolean }) {
  const fmtMoney = useMoney();
  const t = useTranslations("cards");
  const m = cardMoney(card);
  // Nhãn trải các cột trước cột Giá (DV · Đã dùng [· Upsale]) → số nằm thẳng cột Giá.
  const dt = labelCols === 3 ? "col-span-3" : "col-span-2";
  // Voucher = giảm giá đã trừ vào Giá trị → hiện Tổng DV − Voucher ngay trên. Thẻ đã hoàn: Giá trị = phần giữ lại, bỏ qua.
  const voucher = card.voucher_amount && !card.refunded_at ? card.voucher_amount : 0;
  if (brief && !voucher) return null;
  return <dl className="col-span-full grid grid-cols-subgrid gap-y-2 rounded-lg bg-muted/50 px-3 py-2.5 text-sm tabular-nums">
    {voucher ? <>
      <dt className={`${dt} text-muted-foreground`}>{t("itemsTotal")}</dt><dd className="text-right">{fmtMoney(m.value + voucher)}</dd>
      <dt className={`${dt} text-muted-foreground`}>{t("voucher")} <span className="font-mono text-xs">{card.voucher_code}</span></dt>
      <dd className="text-right text-success">− {fmtMoney(voucher)}</dd>
    </> : null}
    <dt className={`${dt} text-muted-foreground`}>{t("value")}</dt><dd className="text-right font-medium">{fmtMoney(m.value)}</dd>
    {brief ? null : <>
      <dt className={`${dt} text-muted-foreground`}>{t("collected")}</dt><dd className="text-right font-medium text-success">{fmtMoney(m.collected)}</dd>
      <dt className={`${dt} font-medium`}>{m.due < 0 ? t("refundOwed") : t("due")}</dt><dd className="text-right"><DueText due={m.due} /></dd>
    </>}
  </dl>;
}

const isActive = (card: TreatmentCard) => !card.cancelled_at && !card.refunded_at && !card.sheet_ref; // thẻ huỷ / đã hoàn / từ sheet: chỉ xem
/** Có yêu cầu hoàn đang chờ admin duyệt (thẻ chưa khoá). */
const refundPending = (card: TreatmentCard) => isActive(card) && !!card.refund_requested_at;
const consultantOf = (card: TreatmentCard, staff: StaffRef[]) => staff.find((s) => s.id === card.created_by)?.user_name ?? "";

type CardProps = {
  card: TreatmentCard;
  tours: Tour[]; // tour của thẻ này
  services: Service[];
  staff: StaffRef[];
  me: CardMe;
};

/**
 * Chi tiết thẻ liệu trình dạng drawer (cột Thẻ trên bảng, trang Thẻ): tiền, dịch vụ, thanh toán, lộ trình tour, lịch sử.
 * Cha giữ id và truyền `card` mới nhất (sau mỗi action server revalidate → props đổi).
 */
export function CardDrawer({ card, tours, services, staff, me, journeyOpen, onOpenCustomer, onClose }: CardProps & {
  /** Sổ sẵn Lộ trình tour (trang Tour: xem toàn bộ tour của thẻ). */
  journeyOpen?: boolean;
  /** Bấm tên khách → popup hồ sơ 360° (trang cha giữ popup). */
  onOpenCustomer?: (customerId: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("cards");
  const [adding, setAdding] = useState(false);
  const canEdit = me.canEdit && isActive(card);
  const canAdd = me.canUpsell && isActive(card);

  // Master (bán thêm, không quyền tiền): "Thêm dịch vụ" là việc chính → nút lớn ở footer (tầm ngón cái), bỏ nút nhỏ ở tiêu đề mục.
  const upsellFooter = canAdd && !me.finance;
  // push={false}: drawer tour mở cạnh (beside) — không đẩy drawer thẻ sang trái.
  return <><FormDrawer open onClose={onClose} width={CARD_DRAWER_WIDTH} push={false}
    footerExtra={me.finance ? <CardActions card={card} tours={tours} me={me} onCancelled={onClose} />
      : upsellFooter ? <Button type="primary" size="large" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{t("addService")}</Button>
      : null}
    title={<div className="min-w-0">
      <div className="flex items-center gap-2 text-lg font-semibold">{card.code} <CardStatusTag card={card} used={usageOf(tours)} /></div>
      <div className="mt-0.5 text-sm font-normal text-muted-foreground">
        {onOpenCustomer ? <button type="button" title={t("openProfile")} onClick={() => onOpenCustomer(card.customer_id)}
          className="hover:text-primary hover:underline">{card.customer?.full_name}</button> : card.customer?.full_name}
      </div>
    </div>}>
    {me.finance ? <CardPrint card={card} services={services} consultant={consultantOf(card, staff)} used={usageOf(tours)} /> : null}
    {card.note ? <p className="mb-4 whitespace-pre-line text-sm text-muted-foreground">{card.note}</p> : null}

    <Section title={t("services")} className="mb-4"
        extra={<div className="flex flex-wrap justify-end gap-2">
          {canEdit ? <SplitPriceButton card={card} services={services} tours={tours} /> : null}
          {canAdd && !upsellFooter ? <Button size="small" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{t("addService")}</Button> : null}
        </div>}>
      <CardServices card={card} tours={tours} services={services} staff={staff} editable={canEdit} money={me.finance} />
    </Section>
    <CardBody card={card} tours={tours} services={services} staff={staff} me={me} beside={CARD_DRAWER_WIDTH} journeyOpen={journeyOpen} />
  </FormDrawer>
  {/* Ngoài drawer thẻ (không lồng) → mở bên cạnh, drawer thẻ giữ nguyên để xem thẻ đang có DV gì. */}
  <AddServiceDrawer open={adding} card={card} tours={tours} services={services} staff={staff} me={me} beside={CARD_DRAWER_WIDTH} onClose={() => setAdding(false)} />
  </>;
}

/**
 * Thẻ liệu trình nằm trong drawer khác (drawer lịch hẹn): luôn hiện toàn bộ — dịch vụ, tiền, thanh toán,
 * lộ trình tour, lịch sử, hoàn / huỷ / in — không thu gọn, không mở thêm drawer thẻ chồng lên.
 * Phẳng (không khung lồng khung): các mục cách nhau bằng đường kẻ, như các mục khác của drawer.
 * `beside` = rộng drawer chứa panel → drawer Thêm dịch vụ mở cạnh. Drawer chứa nên tắt `push` (drawer con không đẩy nó).
 */
export function CardPanel({ card, tours, services, staff, me, beside, journeyOpen }: CardProps & { beside: number; journeyOpen?: boolean }) {
  const t = useTranslations("cards");
  const [adding, setAdding] = useState(false);
  const canEdit = me.canEdit && isActive(card);
  const canAdd = me.canUpsell && isActive(card);

  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="flex min-w-0 items-center gap-2">
        <span className="font-semibold">{card.code}</span>
        <CardStatusTag card={card} used={usageOf(tours)} />
      </span>
      <div className="flex flex-wrap gap-2">
        {canEdit ? <SplitPriceButton card={card} services={services} tours={tours} /> : null}
        {canAdd ? <Button size="small" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{t("addService")}</Button> : null}
      </div>
    </div>
    {/* Dòng dịch vụ sửa được tại chỗ (số buổi, xoá DV, kết quả laser) như drawer thẻ. */}
    <CardServices card={card} tours={tours} services={services} staff={staff} editable={canEdit} money={me.finance} />
    {me.finance ? <CardPrint card={card} services={services} consultant={consultantOf(card, staff)} used={usageOf(tours)} /> : null}
    {card.note ? <p className="whitespace-pre-line text-sm text-muted-foreground">{card.note}</p> : null}
    <CardBody card={card} tours={tours} services={services} staff={staff} me={me} beside={beside} className="mt-1" hidePaymentsTitle journeyOpen={journeyOpen} />
    {me.finance ? <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4 max-sm:[&>*]:flex-1">
      <CardActions card={card} tours={tours} me={me} />
    </div> : null}
    <AddServiceDrawer open={adding} card={card} tours={tours} services={services} staff={staff} me={me} beside={beside} onClose={() => setAdding(false)} />
  </div>;
}

/**
 * Hoàn thẻ · Huỷ thẻ · In thẻ (canh phải). In cần `CardPrint` đang được dựng (ẩn trên màn hình) + window.print() → "Save as PDF".
 * Hoàn: admin hoàn ngay; người khác gửi yêu cầu → chờ admin Duyệt hoàn (form điền sẵn) / Từ chối.
 * Thẻ sheet cũ (chỉ xem): "Dùng tiếp thẻ này" → thành thẻ CRM, tạo tour / thu tiền được như thường.
 * Huỷ thẻ chỉ hiện khi huỷ được (khớp `cancelCard`): chưa thu tiền (Σ thanh toán = 0), chưa tour nào có Master nhận.
 */
function CardActions({ card, tours, me, onCancelled }: Pick<CardProps, "card" | "tours" | "me"> & { onCancelled?: () => void }) {
  const t = useTranslations("cards");
  const active = isActive(card);
  const pending = refundPending(card);
  const canCancel = me.canCancel && active && card.payments.reduce((s, p) => s + p.amount, 0) === 0 && !tours.some((x) => x.technician_id);
  return <>
    {me.canEdit && card.sheet_ref && !card.cancelled_at ? <ConfirmAction danger={false} title={t("adoptTitle")}
      description={<div className="max-w-72">{t("adoptBody")}</div>} okText={t("adopt")} cancelText={t("back")}
      onConfirm={() => runAction(adoptSheetCard(card.id), t("adopted"), t("saveError"))}>
      <Button type="primary">{t("adopt")}</Button>
    </ConfirmAction> : null}
    {me.canEdit && active && (!pending || me.isAdmin)
      ? <RefundCardButton card={card} used={usageOf(tours)} mode={!me.isAdmin ? "request" : pending ? "approve" : "refund"} /> : null}
    {me.isAdmin && me.canEdit && pending ? <ConfirmAction title={t("rejectRefundTitle")} okText={t("rejectRefund")} cancelText={t("back")}
      onConfirm={() => runAction(rejectCardRefund(card.id), t("refundRejected"), t("saveError"))}>
      <Button>{t("rejectRefund")}</Button>
    </ConfirmAction> : null}
    {canCancel ? <ConfirmAction title={t("cancelTitle")} description={t("cancelBody")}
      okText={t("cancelCard")} cancelText={t("back")}
      onConfirm={async () => { if (await runAction(cancelCard(card.id), t("cancelled"), t("saveError"))) onCancelled?.(); }}>
      <Button danger>{t("cancelCard")}</Button>
    </ConfirmAction> : null}
    <Button className="ms-auto" icon={<Printer className="size-4" />} onClick={() => window.print()}>{t("print")}</Button>
  </>;
}

/**
 * Bảng dịch vụ: tên, nhóm · giá, "Đã dùng x/y" (sửa tại chỗ khi `editable`), Upsale · người bán, dòng đã hoàn, đổi / xoá DV, kết quả laser
 * + dòng tổng tiền thẻ (`money` — người không có quyền thẻ, vd Master, chỉ thấy Tổng DV − Voucher = Giá trị, không thấy Đã thu / Công nợ).
 */
function CardServices({ card, tours, services, staff, editable, money, className }: Pick<CardProps, "card" | "tours" | "services" | "staff"> & {
  editable: boolean; money: boolean; className?: string;
}) {
  const fmtMoney = useMoney();
  const t = useTranslations("cards");
  const groups = useServiceGroups();
  const used = usageOf(tours);
  const serviceOf = (id: string) => services.find((s) => s.id === id);
  const itemOf = (id: string | null) => card.items.find((i) => i.id === id);
  // Laser mày đang làm dở: đã có tour Laser, DV mày chưa Làm mới → hỏi kết quả (sạch / còn mực) để lộ trình tính lại.
  const browNew = tours.some((x) => !x.planned && x.service_detail === "new"
    && serviceOf(itemOf(x.card_item_id)?.service_id ?? "")?.group_id === "alis");
  const laserPending = (item: CardItem) => !item.refunded_at && !browNew && used(item.id) > 0
    && serviceOf(item.service_id)?.group_id === "laser" && card.items.some((i) => !i.refunded_at && serviceOf(i.service_id)?.group_id === "alis");

  // Bảng chia cột (subgrid, thẳng hàng giữa các dòng + dòng tổng): Dịch vụ (nhóm ở dòng dưới) · Đã dùng · Upsale (người bán,
  // Sales chia tour) · Giá · đổi + xoá (mép phải, chỉ khi sửa được). Nút chỉ hiện khi hover dòng / focus (máy cảm ứng: luôn hiện).
  // Dòng DV không nền (lề ngang px-3 = khối tổng → số thẳng cột); chỉ khối tổng nền xám.
  const head = "text-xs font-medium text-muted-foreground";
  // Điện thoại: bỏ cột Upsale (chật), người bán thêm hiện dưới tên DV.
  const mobile = useIsMobile();
  const cols = ["minmax(0,1fr)", "auto", ...(mobile ? [] : ["auto"]), "auto", ...(editable ? ["auto"] : [])].join("_");
  return <div className={`grid gap-x-4 gap-y-1 ${className ?? ""}`} style={{ gridTemplateColumns: cols.replaceAll("_", " ") }}>
    <div className="col-span-full grid grid-cols-subgrid border-b border-border px-3 pb-1.5">
      <span className={head}>{t("colService")}</span>
      <span className={head}>{t("usedHeader")}</span>
      {mobile ? null : <span className={head}>{t("upsale")}</span>}
      <span className={`${head} text-right`}>{t("colPrice")}</span>
    </div>
    <ul className="col-span-full grid grid-cols-subgrid">
    {card.items.map((item) => {
      const s = serviceOf(item.service_id);
      const n = used(item.id);
      // Upsale (bán thêm vào thẻ có sẵn): người bán + Sales chia tour. DV bán lúc tạo thẻ: trống.
      const upsale = <div className="flex max-w-40 min-w-0 flex-col gap-0.5 text-xs">
        {item.is_upsale ? <>
          <span className="inline-flex min-w-0 items-center gap-1" title={t("upsaleHint")}>
            <TrendingUp className="size-3.5 shrink-0 text-success" aria-label={t("upsale")} />
            {item.created_by ? staffName(staff, item.created_by) : DASH}
          </span>
          {item.shared_sales_id ? <span className="inline-flex min-w-0 items-center gap-1 text-muted-foreground" title={t("sharedSales")}>
            <Handshake className="size-3.5 shrink-0" aria-label={t("sharedSales")} />
            {staffName(staff, item.shared_sales_id)}
          </span> : null}
        </> : null}
      </div>;
      return <li key={item.id} className="group col-span-full grid grid-cols-subgrid items-center border-b border-border/60 px-3 py-2 last:border-b-0">
        <div className="min-w-0">
          <div className={item.refunded_at ? "truncate text-sm line-through opacity-60" : "truncate text-sm font-medium"}>{s?.name ?? "—"}</div>
          {s ? <div className="text-xs text-muted-foreground">{groups.name(s.group_id)}</div> : null}
          {mobile && item.is_upsale ? <div className="mt-1">{upsale}</div> : null}
          {editable && laserPending(item) ? <LaserResult item={item} used={n} /> : null}
          {item.refunded_at ? <div className="mt-1 text-xs text-destructive">
            {t("refundedLine", { amount: fmtMoney(item.refund_amount ?? 0), date: dayjs(item.refunded_at).format("DD/MM/YYYY") })}
            {item.refund_note ? ` · ${item.refund_note}` : ""}
          </div> : null}
        </div>
        {/* Mực / phí Master: không tạo tour → không có buổi. */}
        <div className="text-sm">{isTourable(item) ? <SessionsCell item={item} used={n} editable={editable && !item.refunded_at} /> : DASH}</div>
        {mobile ? null : upsale}
        <div className={`text-right text-sm tabular-nums ${item.refunded_at ? "line-through opacity-60" : ""}`}>{fmtMoney(item.price)}</div>
        {editable ? <div className="transition-opacity group-hover:opacity-100 focus-within:opacity-100 motion-reduce:transition-none [@media(hover:hover)]:opacity-0">
          {!item.refunded_at ? <div className="flex">
            {s ? <EditItemButton card={card} item={item} service={s} services={services} tours={tours.filter((x) => x.card_item_id === item.id)} /> : null}
            <DeleteItemButton item={item} name={s?.name ?? ""} used={n} last={card.items.length < 2} />
          </div> : null}
        </div> : null}
      </li>;
    })}
    </ul>
    <MoneyStats card={card} labelCols={mobile ? 2 : 3} brief={!money} />
  </div>;
}

/** Thanh toán (form thu tiền — ẩn khi đã thu đủ, Công nợ ≤ 0) + Lộ trình tour (tạo tour, mở drawer tour) + Lịch sử — chung cho drawer thẻ và CardPanel. */
function CardBody({ card, tours, services, staff, me, beside, className, hidePaymentsTitle, journeyOpen = false }: CardProps & {
  /** Lộ trình tour sổ sẵn (mặc định thu gọn). */
  journeyOpen?: boolean;
  /** Rộng drawer chứa thẻ → drawer tour mở cạnh, không đè. */
  beside: number;
  className?: string;
  /** Drawer lịch hẹn (CardPanel): bỏ tiêu đề "Thanh toán" — form thu tiền tự rõ nghĩa. */
  hidePaymentsTitle?: boolean;
}) {
  const fmtMoney = useMoney();
  const t = useTranslations("cards");
  const tt = useTranslations("tour");
  const [creatingTour, setCreatingTour] = useState(false);
  const [tourId, setTourId] = useState<string | null>(null);
  // Lộ trình tour mặc định thu gọn — bấm "Xem chi tiết" mới sổ ra (trang Tour: sổ sẵn).
  const [showJourney, setShowJourney] = useState(journeyOpen);
  const active = isActive(card);
  const canEdit = me.canEdit && active;
  const serviceOf = (id: string) => services.find((s) => s.id === id);
  const itemOf = (id: string | null) => card.items.find((i) => i.id === id);
  const journey = [...tours].sort((a, b) => a.tour_date.localeCompare(b.tour_date));
  const openTour = tours.find((x) => x.id === tourId);

  const block = "border-t border-border pt-4";
  return <div className={`flex flex-col gap-4 ${className ?? ""}`}>
    {me.finance ? <Section title={hidePaymentsTitle ? undefined : t("payments")} className={block}>
      {canEdit && cardMoney(card).due > 0 ? <PaymentForm card={card} /> : null}
      {/* Voucher là giảm giá → nằm ở khối Giá trị thẻ (MoneyStats), không lặp ở đây. */}
      {card.deposit_used || card.payments.length || card.refunded_at || refundPending(card) ? <ul className="flex flex-col divide-y divide-border text-sm">
        {card.deposit_used ? <li className="flex justify-between gap-3 py-2.5">
          <span className="text-muted-foreground">{t("depositUsed")}</span>
          <span className="tabular-nums text-success">{fmtMoney(card.deposit_used)}</span>
        </li> : null}
        {[...card.payments].sort((a, b) => a.paid_at.localeCompare(b.paid_at)).map((p) => <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2">{dayjs(p.paid_at).format("DD/MM/YYYY")} · {t(`method.${p.method}`)}
              {p.created_by ? <span className="text-muted-foreground">{staffName(staff, p.created_by)}</span> : null}
            </div>
            {p.note ? <div className="text-xs text-muted-foreground">{p.note}</div> : null}
            {p.images.length || canEdit ? <div className="mt-1 flex flex-wrap items-center gap-1"><Image.PreviewGroup>
              {p.images.map((url) => <Image key={url} src={url} alt="" width={40} height={40} className="rounded object-cover" />)}
            </Image.PreviewGroup>
              {canEdit ? <AddPaymentPhotos paymentId={p.id} /> : null}
            </div> : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span className={p.amount < 0 ? "tabular-nums text-destructive" : "tabular-nums text-success"}>
              {p.amount < 0 ? `− ${fmtMoney(-p.amount)}` : fmtMoney(p.amount)}
            </span>
            {me.isAdmin && active ? <ConfirmAction title={t("deletePaymentTitle")} okText={t("delete")} cancelText={t("back")}
              onConfirm={() => runAction(deleteCardPayment(p.id), t("saved"), t("saveError"))}>
              <Button type="text" size="small" aria-label={t("delete")} icon={<Trash2 className="size-4" />} />
            </ConfirmAction> : null}
          </div>
        </li>)}
        {/* Hoàn cả thẻ: dòng cuối, trừ vào Đã thu. */}
        {card.refunded_at ? <li className="flex items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 font-medium text-destructive">{t("cardRefund")} · {dayjs(card.refunded_at).format("DD/MM/YYYY")}
              {card.refund_method ? ` · ${t(`method.${card.refund_method}`)}` : ""}
              {card.refunded_by ? <span className="font-normal text-muted-foreground">{staffName(staff, card.refunded_by)}</span> : null}
            </div>
            {card.refund_note ? <div className="text-xs text-muted-foreground">{card.refund_note}</div> : null}
          </div>
          <span className="shrink-0 tabular-nums text-destructive">− {fmtMoney(card.refund_amount ?? 0)}</span>
        </li> : null}
        {/* Yêu cầu hoàn chờ admin duyệt: chưa trừ vào Đã thu. */}
        {refundPending(card) ? <li className="flex items-center justify-between gap-3 rounded-md bg-warning/10 px-3 py-3">
          <div className="min-w-0">
            <div className="font-medium text-warning">{t("status.refundPending")}</div>
            <div className="text-xs text-muted-foreground">
              {t("refundPendingLine", { by: staff.find((s) => s.id === card.refund_requested_by)?.user_name ?? "—",
                amount: fmtMoney(card.refund_request_amount ?? 0), date: dayjs(card.refund_requested_at).format("DD/MM/YYYY") })}
              {card.refund_request_method ? ` · ${t(`method.${card.refund_request_method}`)}` : ""}
            </div>
            {card.refund_request_note ? <div className="text-xs text-muted-foreground">{card.refund_request_note}</div> : null}
          </div>
          <span className="shrink-0 tabular-nums text-warning">− {fmtMoney(card.refund_request_amount ?? 0)}</span>
        </li> : null}
      </ul> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("noPayments")} />}
    </Section> : null}

    <Section title={t("journey")} className={block} extra={<div className="flex items-center gap-2">
      {canEdit && card.items.some((i) => !i.refunded_at && isTourable(i))
        ? <Button size="small" type="primary" icon={<Route className="size-4" />} onClick={() => setCreatingTour(true)}>{t("createTour")}</Button> : null}
      <Button size="small" aria-expanded={showJourney} icon={showJourney ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        onClick={() => setShowJourney((v) => !v)}>{showJourney ? t("journeyHide") : t("journeyShow", { count: journey.length })}</Button>
    </div>}>
      {!showJourney ? null : journey.length ? <ol className="relative ms-2 border-s border-border">
        {journey.map((tour) => {
          const item = itemOf(tour.card_item_id);
          return <li key={tour.id} className={tour.planned ? "ms-4 pb-3 opacity-70" : "ms-4 pb-3"}>
            <span className={`absolute -start-1.5 mt-2 size-3 rounded-full border-2 ${tour.planned
              ? "border-dashed border-muted-foreground bg-background" : "border-background bg-primary"}`} />
            <button type="button" onClick={() => setTourId(tour.id)}
              className="w-full cursor-pointer rounded-md p-2 text-left hover:bg-muted">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium tabular-nums">{dayjs(tour.tour_date).format("DD/MM/YYYY")}</span>
                <TourStatusTag tour={tour} />
              </div>
              <div className="text-sm">{serviceOf(item?.service_id ?? tour.service_id)?.name ?? "—"}
                {tour.service_detail ? <span className="text-muted-foreground"> · {kindText(tt, tour)}</span> : null}</div>
              <div className="text-xs text-muted-foreground">{tour.planned ? tt("plannedShort")
                : tour.technician_id ? staffName(staff, tour.technician_id) : tt("status_pending")}</div>
            </button>
          </li>;
        })}
      </ol> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("noTours")} />}
    </Section>
    {/* Nhật ký thẻ có thao tác tiền (thu / hoàn) — cần quyền thẻ (getCardHistory: cards.view). */}
    {me.finance ? <AuditHistory queryKey={["card-history", card.id]} load={() => getCardHistory(card.id)} refresh={[card, tours]}
      services={services} staff={staff} kindLabel={(k) => kindText(tt, k)} className={block} /> : null}

    {creatingTour ? <CreateCardTourModal card={card} services={services} tours={tours} isAdmin={me.isAdmin}
      onClose={() => setCreatingTour(false)} /> : null}
    {openTour ? <TourDrawer key={openTour.id} tour={openTour} me={me.tour} services={services} staff={staff}
      beside={beside} onClose={() => setTourId(null)} /> : null}
  </div>;
}

/** Drawer thêm DV vào thẻ, mở cạnh drawer đang chứa thẻ (rộng `beside` px). */
function AddServiceDrawer({ open, card, tours, services, staff, me, beside, onClose }: CardProps & {
  open: boolean; beside: number; onClose: () => void;
}) {
  const t = useTranslations("cards");
  // Master bán thêm (không có cards.edit) → chọn Sales chia tour.
  const salesOptions = me.canEdit ? undefined : staffOptions(staff, null, SALES_DEPARTMENTS);
  return <CardItemsDrawer open={open} submitText={t("addService")}
    services={services} existing={card.items.filter((i) => !i.refunded_at)} currentValue={cardMoney(card).value} beside={beside}
    planned={tours.filter((x) => x.planned)} salesOptions={salesOptions}
    onClose={onClose} onSubmit={(items, _note, _plan, sendMeta, _voucher, sharedSales) =>
      runAction(addCardItems(card.id, items, sendMeta, sharedSales ?? null), t("saved"), t("saveError"))} />;
}

/**
 * Số buổi "Đã dùng x/y" — nhấp đúp (hoặc Enter khi đang chọn) để sửa tại chỗ: Enter / rời ô = lưu, Esc = huỷ.
 * Không nhỏ hơn số tour đã có; hết buổi = xong liệu trình, không còn nhắc dặm / kiểm tra laser.
 */
function SessionsCell({ item, used, editable }: { item: CardItem; used: number; editable: boolean }) {
  const t = useTranslations("cards");
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState<number | null>(item.sessions);
  const [pending, start] = useTransition();
  const closed = useRef(false); // Enter / Esc đóng ô → bỏ qua blur theo sau
  const min = Math.max(used, 1);
  const open = () => { closed.current = false; setValue(item.sessions); setEditing(true); };
  const close = (save: boolean) => {
    if (closed.current) return;
    closed.current = true;
    setEditing(false);
    if (!save || value == null || value < min || value > 100 || value === item.sessions) return;
    start(async () => { await runAction(updateCardItemSessions(item.id, value), t("saved"), t("saveError")); });
  };
  if (editing) return <InputNumber<number> size="small" autoFocus className="w-20" min={min} max={100} precision={0}
    value={value} onChange={setValue} aria-label={t("sessions")} suffix={`/${item.sessions}`}
    onPressEnter={() => close(true)} onBlur={() => close(true)}
    onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close(false); } }} />;
  // Cột "Đã dùng": hiện gọn x/y, câu đầy đủ ở title / aria.
  const text = t("usedSessions", { used, total: item.sessions });
  const short = `${used}/${item.sessions}`;
  const color = used >= item.sessions ? "text-success" : "text-muted-foreground";
  if (!editable) return <span className={`tabular-nums ${color}`} title={text}>{short}</span>;
  return <span role="button" tabIndex={0} title={t("editSessionsHint")} aria-label={`${text} — ${t("editSessionsHint")}`}
    onDoubleClick={open} onKeyDown={(e) => { if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); open(); } }}
    className={`-mx-1 cursor-text rounded px-1 tabular-nums select-none hover:bg-muted ${color} ${pending ? "opacity-50" : ""}`}>
    {short}
  </span>;
}

/**
 * Kết quả laser (KTV báo sau buổi laser): Sạch → số buổi Laser = số đã làm (lên Làm mới luôn);
 * Còn mực → +1 buổi Laser. Lộ trình dự kiến tự tính lại theo số buổi (server sync).
 */
function LaserResult({ item, used }: { item: CardItem; used: number }) {
  const t = useTranslations("cards");
  const [pending, start] = useTransition();
  const set = (sessions: number) => start(async () => {
    await runAction(updateCardItemSessions(item.id, sessions), t("saved"), t("saveError"));
  });
  return <div className="mt-2 flex flex-wrap gap-2">
    <Button size="small" disabled={pending || item.sessions <= used} onClick={() => set(used)}>{t("laserClean")}</Button>
    {/* Đã có Laser dự kiến tiếp theo (số buổi > đã làm) → còn mực thì cứ theo lộ trình, không cần thêm. */}
    <Button size="small" disabled={pending || item.sessions > used || used >= 100} onClick={() => set(used + 1)}>
      {t("laserMore")}
    </Button>
  </div>;
}

/** Xoá 1 DV khỏi thẻ (nhật ký ghi lại) — chỉ khi DV chưa có tour và thẻ còn DV khác. */
function DeleteItemButton({ item, name, used, last }: { item: CardItem; name: string; used: number; last: boolean }) {
  const t = useTranslations("cards");
  const blocked = used > 0 ? t("error.itemHasTours") : last ? t("error.lastItem") : null;
  const button = <Button size="small" type="text" danger disabled={!!blocked} aria-label={t("deleteItem")}
    icon={<Trash2 className="size-4" />} />;
  if (blocked) return <span title={blocked}>{button}</span>;
  return <ConfirmAction title={t("deleteItemTitle", { name })} description={t("deleteItemBody")} okText={t("delete")} cancelText={t("back")}
    onConfirm={() => runAction(deleteCardItem(item.id), t("itemDeleted"), t("saveError"))}>
    <span title={t("deleteItem")}>{button}</span>
  </ConfirmAction>;
}

/**
 * Hoàn cả thẻ: tiền hoàn ≤ Đã thu (gợi ý theo buổi chưa làm) → thẻ khoá, Công nợ 0, tour dự kiến bị xoá.
 * mode: refund = admin hoàn ngay; request = gửi yêu cầu chờ admin duyệt; approve = admin duyệt (điền sẵn theo yêu cầu, sửa được).
 */
function RefundCardButton({ card, used, mode }: {
  card: TreatmentCard; used: (itemId: string) => number; mode: "refund" | "request" | "approve";
}) {
  const t = useTranslations("cards");
  const range = cardRefundRange(card, used);
  const approve = mode === "approve";
  const request = mode === "request";
  const initial = () => approve
    ? { amount: card.refund_request_amount, method: card.refund_request_method ?? "cash", note: card.refund_request_note }
    : { amount: range.suggest, method: "cash" as CardPaymentMethod, note: "" };
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState<number | null>(() => initial().amount);
  const [method, setMethod] = useState<CardPaymentMethod>(() => initial().method);
  const [note, setNote] = useState(() => initial().note);
  const [pending, start] = useTransition();
  const over = amount != null && amount > range.max;
  const label = t(approve ? "approveRefund" : request ? "refundRequest" : "refundCard");
  const save = () => start(async () => {
    const ok = await runAction(refundCard(card.id, { amount: amount ?? 0, method, note }),
      t(request ? "refundRequested" : "cardRefunded"), t("saveError"));
    if (ok) setOpen(false);
  });
  return <Popover trigger="click" placement="topLeft" open={open} title={t(request ? "refundRequestTitle" : "refundCardTitle")}
    onOpenChange={(v) => {
      setOpen(v);
      if (v) { const x = initial(); setAmount(x.amount); setMethod(x.method); setNote(x.note); }
    }}
    content={<div className="flex w-72 flex-col gap-3">
      <p className="text-xs text-muted-foreground">{t(request ? "refundRequestBody" : "refundCardBody")}</p>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">{t("refundAmount")}
        <MoneyInput value={amount} onChange={setAmount} ariaLabel={t("refundAmount")} />
        {over ? <span className="text-destructive">{t("error.refundOverPaid")} ({formatRupiah(range.max)})</span>
          : <span>{t("refundCardHint", { max: formatRupiah(range.max) })}</span>}
      </label>
      {amount ? <Radio.Group optionType="button" value={method} onChange={(e) => setMethod(e.target.value)} className="flex! w-full"
        options={CARD_PAYMENT_METHODS.map((m) => ({ value: m, label: t(`method.${m}`), className: "flex-auto px-2! text-center whitespace-nowrap" }))} /> : null}
      <Input.TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("refundReason")} autoSize={{ minRows: 2 }} maxLength={2000} />
      <Button danger type="primary" loading={pending} disabled={amount == null || over || !note.trim()} onClick={save}>{label}</Button>
    </div>}>
    <Button danger type={approve ? "primary" : "default"} icon={<RotateCcw className="size-4" />}>{label}</Button>
  </Popover>;
}

/** Thêm ảnh vào khoản thu đã lưu (quên / chưa kịp đính kèm lúc thu) — tải xong lưu ngay; chỉ thêm, không xoá. */
function AddPaymentPhotos({ paymentId }: { paymentId: string }) {
  const t = useTranslations("cards");
  const tt = useTranslations("tour");
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const onFiles = (files: File[]) => start(async () => {
    try {
      const urls = await uploadPhotos(files, "payment");
      if (urls.length) await runAction(addCardPaymentImages(paymentId, urls), tt("photoSaved"), t("saveError"));
    } catch (error) {
      toast.error(normalizeError(error).message);
    }
  });
  return <>
    <Button type="dashed" className="h-10" loading={pending} icon={<ImagePlus className="size-4" />} onClick={() => input.current?.click()}>{tt("addPhoto")}</Button>
    <input ref={input} type="file" accept="image/*" multiple hidden
      onChange={(e) => { onFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
  </>;
}

/**
 * Form thu tiền hiện sẵn (số âm = hoàn tiền khách): 1 hàng số tiền + cách thu.
 * Ghi chú + ảnh bill + nút Thu tiền chỉ hiện khi đã nhập số tiền. Chỉ lưu khi bấm nút, không dùng <form>: Enter / "Go" trên
 * điện thoại từng lưu khoản thu trước khi kịp thêm ảnh, mà khoản thu đã lưu chỉ thêm ảnh được, không sửa được số tiền / cách thu.
 */
function PaymentForm({ card }: { card: TreatmentCard }) {
  const t = useTranslations("cards");
  const [amount, setAmount] = useState<number | null>(null);
  const [method, setMethod] = useState<CardPaymentMethod>("cash");
  const [note, setNote] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const range = paymentRange(card);
  // Vượt khoảng → báo ngay + khoá nút (DB cũng chặn: trigger treatment_card_payments_guard).
  const over = amount == null ? null
    : amount > range.max ? `${t("error.paymentOverDue")} (${formatRupiah(range.max)})`
    : amount < range.min ? `${t("error.refundOverPaid")} (${formatRupiah(-range.min)})`
    : null;
  const save = () => start(async () => {
    if (await runAction(addCardPayment(card.id, { amount: amount ?? 0, method, note, images }), t("saved"), t("saveError"))) {
      setAmount(null); setNote(""); setImages([]);
    }
  });
  return <div className="flex flex-col gap-2">
    <RupiahTarget label={t("due")} idr={range.max} />
    <div className="flex flex-wrap items-center gap-2">
      <MoneyInput className="min-w-40 flex-1" value={amount} onChange={setAmount} min={-1e13} ariaLabel={t("amount")} />
      <Radio.Group optionType="button" value={method} onChange={(e) => setMethod(e.target.value)}
        options={CARD_PAYMENT_METHODS.map((m) => ({ value: m, label: t(`method.${m}`), className: "whitespace-nowrap" }))} />
    </div>
    {over ? <span className="text-xs text-destructive">{over}</span> : null}
    {amount ? <>
      <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("note")} maxLength={2000} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PhotoField kind="payment" label={t("paymentPhotos")} value={images} onChange={async (next) => setImages(next)} onBusyChange={setUploading} />
        <Button type="primary" loading={pending || uploading} disabled={!!over} icon={<Wallet className="size-4" />} onClick={save}>{t("addPayment")}</Button>
      </div>
    </> : null}
  </div>;
}

/**
 * Tạo tour từ thẻ: mỗi DV chọn = 1 tour. DV có lộ trình dự kiến → tạo đúng tour dự kiến kế tiếp (Loại theo lộ trình,
 * ngày mặc định = ngày dự kiến, chưa tới thì hôm nay); DV không có lộ trình (vd. môi) → chọn Loại tay như cũ.
 * Số lần server tự tính theo tour đã có; nhãn là bản xem trước ("Dặm 1"). Chỉ DV tạo tour được; vượt số buổi chỉ admin.
 */
function CreateCardTourModal({ card, services, tours, isAdmin, onClose }: {
  card: TreatmentCard;
  services: Service[];
  tours: Tour[];
  isAdmin: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("cards");
  const tt = useTranslations("tour");
  const items = card.items.filter((i) => !i.refunded_at && isTourable(i));
  const ofItem = (id: string) => tours.filter((x) => x.card_item_id === id && !x.planned); // tour dự kiến không tính buổi
  // Tour dự kiến kế tiếp của DV — server cũng biến đúng tour dự kiến sớm nhất của DV thành tour thật.
  const nextPlanned = (id: string) => tours.filter((x) => x.card_item_id === id && x.planned)
    .sort((a, b) => a.tour_date.localeCompare(b.tour_date))[0];
  const suggest = (item: CardItem): TourKind => {
    const plan = nextPlanned(item.id);
    if (plan?.service_detail) return plan.service_detail as TourKind;
    const s = services.find((x) => x.id === item.service_id);
    return s ? suggestTourKind(s, ofItem(item.id)) : "new";
  };
  const today = dayjs().format("YYYY-MM-DD");
  // Tick sẵn tour dự kiến sớm nhất của thẻ; chưa có lộ trình thì DV đang đến hạn, không có nữa thì khi thẻ còn đúng 1 DV còn buổi.
  const [picked, setPicked] = useState<Record<string, TourKind | null>>(() => {
    const open = items.filter((i) => ofItem(i.id).length < i.sessions);
    const first = open.filter((i) => nextPlanned(i.id))
      .sort((a, b) => nextPlanned(a.id).tour_date.localeCompare(nextPlanned(b.id).tour_date))[0];
    const due = new Set(journeyDue([card], tours).map((d) => d.item.id));
    const pick = first ? [first] : due.size ? open.filter((i) => due.has(i.id)) : open.length === 1 ? open : [];
    return Object.fromEntries(pick.map((i) => [i.id, suggest(i)]));
  });
  const chosen = Object.entries(picked).filter((e): e is [string, TourKind] => e[1] != null);
  // Ngày theo tour dự kiến đang chọn (sớm nhất, đã qua thì hôm nay) cho tới khi người dùng tự sửa ngày.
  const [manualDate, setManualDate] = useState<string | null>(null);
  const plannedDate = chosen.map(([id]) => nextPlanned(id)?.tour_date).filter((d): d is string => !!d).sort()[0];
  const date = manualDate ?? (plannedDate && plannedDate > today ? plannedDate : today);
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const submit = () => start(async () => {
    const ok = await runAction(createCardTours(card.id, {
      tour_date: date, tour_time: time || null, note, items: chosen.map(([card_item_id, kind]) => ({ card_item_id, kind })),
    }), t("toursCreated", { count: chosen.length }), t("saveError"));
    if (ok) onClose();
  });

  return <Modal open centered title={t("createTourTitle", { code: card.code })} onCancel={onClose} okText={t("createTour")} cancelText={t("back")}
    okButtonProps={{ loading: pending, disabled: !chosen.length || !date }} cancelButtonProps={{ disabled: pending }} onOk={submit}>
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <label className="flex flex-col gap-1 text-sm">{tt("date")}
          <DatePicker value={date} onChange={(v) => setManualDate(v ?? null)} allowClear={false} />
        </label>
        <label className="flex flex-col gap-1 text-sm">{tt("time")}
          <TimePicker value={time} onChange={setTime} placeholder={tt("timePlaceholder")} />
        </label>
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const s = services.find((x) => x.id === item.service_id);
          const kind = picked[item.id];
          const on = kind != null;
          const done = ofItem(item.id).length;
          const full = done >= item.sessions;
          const extend = full && extendsLaser(s);
          const plan = nextPlanned(item.id);
          const planKind = (plan?.service_detail ?? null) as TourKind | null;
          return <li key={item.id} className={`flex items-center gap-3 rounded-lg border p-3 ${on ? "border-primary bg-primary/5" : "border-border"}`}>
              <Checkbox checked={on} aria-label={s?.name} disabled={full && !extend && !isAdmin && !on}
                onChange={(e) => setPicked((p) => ({ ...p, [item.id]: e.target.checked ? suggest(item) : null }))} />
              <div className="min-w-0 flex-1">
                <div className="font-medium">{s?.name ?? "—"}
                  {planKind ? <span className="text-muted-foreground"> · {kindText(tt, tourKindDetail(planKind, date, ofItem(item.id)))}</span> : null}</div>
                <div className="text-xs text-muted-foreground">
                  {plan ? <>{t("plannedOn", { date: dayjs(plan.tour_date).format("DD/MM/YYYY") })} · </> : null}
                  {t("usedSessions", { used: done, total: item.sessions })}
                  {full ? <span className="text-warning"> · {t(extend ? "sessionsExtend" : isAdmin ? "overSessions" : "sessionsFull")}</span> : null}
                </div>
              </div>
              {/* Có lộ trình → Loại theo lộ trình; không có → chọn tay. */}
              {planKind ? null : <Select<TourKind> size="small" className="w-28" disabled={!on} value={kind ?? undefined} aria-label={tt("kind")}
                onChange={(v) => setPicked((p) => ({ ...p, [item.id]: v }))}
                options={TOUR_KINDS.map((k) => ({ value: k, label: kindText(tt, tourKindDetail(k, date, ofItem(item.id))) }))} />}
          </li>;
        })}
      </ul>
      <Divider className="my-0" />
      <label className="flex flex-col gap-1 text-sm">{tt("note")}
        <Input.TextArea value={note} onChange={(e) => setNote(e.target.value)} autoSize={{ minRows: 2, maxRows: 6 }} maxLength={10000} />
      </label>
    </div>
  </Modal>;
}

/** Tour của 1 thẻ (theo dòng dịch vụ). */
export const toursOfCard = (card: TreatmentCard, tours: Tour[]) =>
  tours.filter((x) => card.items.some((i) => i.id === x.card_item_id));
