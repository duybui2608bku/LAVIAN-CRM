"use client";

import { useMemo, useState, useTransition } from "react";
import { Button, Form, Select } from "antd";
import { CheckCircle2, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { addTourNote, claimTour, confirmPlannedTour, confirmTour, deleteTourNote, getTourHistory, releaseTour, updateTour } from "@/app/(app)/tour/actions";
import { AuditHistory } from "@/components/cards/audit-history";
import { StatusTag } from "@/components/common/cells";
import { ConfirmAction } from "@/components/common/confirm-action";
import { DatePicker, TimePicker } from "@/components/common/date-picker";
import { FormDrawer } from "@/components/common/form-drawer";
import { NotesPanel } from "@/components/common/notes";
import { Section } from "@/components/common/section";
import { staffName, staffOptions, type StaffRef } from "@/components/common/user-avatar";
import { usePickCustomers } from "@/components/customers/use-pick-customers";
import { PhotoField } from "@/components/tour/photo-field";
import { useMoney } from "@/hooks/use-money";
import { toVnd } from "@/lib/currency";
import { toast } from "@/lib/toast";
import { hhmm, tourCommission, tourStatus, type TourStatus } from "@/lib/tours";
import type { Service } from "@/types/service";
import type { Tour, TourImageField, TourPatch } from "@/types/tour";
import { TECHNICIAN_DEPARTMENTS } from "@/types/user";

// canEdit/canDelete = quyền bộ phận tour.edit/tour.delete; quản lý (xác nhận, gán KTV) = isAdmin.
// canPlan = chốt lịch tour dự kiến (tour.edit | cards.edit).
export type TourMe = { id: string; isAdmin: boolean; isTechnician: boolean; canEdit: boolean; canDelete: boolean; canPlan: boolean };
type T = ReturnType<typeof useTranslations<"tour">>;

const STATUS_COLOR: Record<TourStatus, string> = { planned: "default", pending: "gold", claimed: "blue", confirmed: "green" };

export const TourStatusTag = ({ tour }: { tour: Pick<Tour, "technician_id" | "confirmed_at" | "planned"> }) => {
  const t = useTranslations("tour");
  const status = tourStatus(tour);
  return <StatusTag color={STATUS_COLOR[status]} label={t(`status_${status}`)} />;
};

/** "Lần n" của tour — dịch vụ chi tiết (New/Retouch/Laser…) suy từ lần, không hiện trên UI (sếp làm lại sau). */
/** Nhãn Loại tour: "Laser 2", "Làm mới", "Dặm 1" (Debt cũ không số); chưa có → "". */
export const kindText = (t: T, tour: Pick<Tour, "service_detail" | "service_session">) =>
  tour.service_detail ? [t(`detail_${tour.service_detail}`), tour.service_session].filter(Boolean).join(" ") : "";

/** Gọi server action, hiện toast; trả true khi thành công. */
export async function runAction(action: Promise<{ error?: string }>, success: string, failed: string) {
  try {
    const result = await action;
    if (result.error) { toast.error(result.error); return false; }
    toast.success(success);
    return true;
  } catch {
    toast.error(failed);
    return false;
  }
}

const serviceOptions = (services: Service[], current?: string) => services
  .filter((s) => s.is_active || s.id === current).map((s) => ({ value: s.id, label: s.name }));

/** Lịch sử thao tác của tour (nhật ký DB) — cuối drawer. */
function TourHistory({ tour, services, staff }: Pick<DrawerProps, "tour" | "services" | "staff">) {
  const t = useTranslations("tour");
  return <AuditHistory queryKey={["tour-history", tour.id]} load={() => getTourHistory(tour.id)} refresh={[tour]}
    services={services} staff={staff} kindLabel={(k) => kindText(t, k)} className="mt-4" />;
}

type WorkValues = Pick<TourPatch, "tour_date" | "customer_id" | "service_id" | "technician_id">
  & { tour_time?: string };

type DrawerProps = {
  tour: Tour;
  me: TourMe;
  services: Service[];
  staff: StaffRef[];
  /** Mở cạnh drawer chứa nó (rộng `beside` px, vd. drawer thẻ / lịch hẹn) thay vì đè lên. */
  beside?: number;
  /** Thẻ liệu trình của tour (trang Tour) — hiện ngay trong drawer tour, không mở drawer thẻ riêng. */
  card?: React.ReactNode;
  onClose: () => void;
};

/**
 * Drawer xem/sửa 1 tour — dùng chung cho KTV (nhận, điền chi tiết + ảnh), CSKH và admin (xác nhận).
 * Tour dự kiến (lộ trình tự sinh) → drawer Chốt lịch. Cha chỉ render khi có tour, `key={tour.id}` để form nạp lại theo tour.
 */
export function TourDrawer(props: DrawerProps) {
  return props.tour.planned ? <PlannedTourDrawer {...props} /> : <WorkTourDrawer {...props} />;
}

/** Tour dự kiến: chỉ xem + chọn ngày + Chốt lịch (thành tour thật, vào Chờ nhận; tour dự kiến sau dời theo). */
function PlannedTourDrawer({ tour, me, services, staff, beside, card, onClose }: DrawerProps) {
  const t = useTranslations("tour");
  const [date, setDate] = useState(tour.tour_date);
  const [time, setTime] = useState(hhmm(tour.tour_time) ?? "");
  const [pending, start] = useTransition();
  const schedule = () => start(async () => {
    if (await runAction(confirmPlannedTour(tour.id, date, time || null), t("scheduled"), t("saveError"))) onClose();
  });
  return <FormDrawer open onClose={onClose} pending={pending} width={520} beside={beside}
    title={<span className="flex items-center gap-2">{tour.customer?.full_name ?? t("title")} <TourStatusTag tour={tour} /></span>}
    submitText={t("schedule")} onSubmit={me.canPlan ? schedule : undefined}>
    <p className="mb-4 text-sm text-muted-foreground">{t("plannedHint")}</p>
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-sm">
      <dt className="text-muted-foreground">{t("date")}</dt>
      <dd>{me.canPlan ? <DatePicker allowClear={false} value={date} onChange={(v) => setDate(v || tour.tour_date)} />
        : dayjs(tour.tour_date).format("DD/MM/YYYY")}</dd>
      {me.canPlan ? <><dt className="text-muted-foreground">{t("time")}</dt>
        <dd><TimePicker value={time} onChange={setTime} placeholder={t("timePlaceholder")} /></dd></> : null}
      <dt className="text-muted-foreground">{t("customer")}</dt>
      <dd>{tour.customer?.full_name} {tour.customer?.phone ? <a href={`tel:${tour.customer.phone}`} className="text-muted-foreground">· {tour.customer.phone}</a> : null}</dd>
      <dt className="text-muted-foreground">{t("service")}</dt>
      <dd>{services.find((s) => s.id === tour.service_id)?.name ?? "—"}</dd>
      <dt className="text-muted-foreground">{t("kind")}</dt>
      <dd>{kindText(t, tour) || "—"}</dd>
    </dl>
    {card ? <Section title={t("cardSection")} className="mt-6">{card}</Section> : null}
    <TourHistory tour={tour} services={services} staff={staff} />
  </FormDrawer>;
}

function WorkTourDrawer({ tour, me, services, staff, beside, card, onClose }: DrawerProps) {
  const t = useTranslations("tour");
  const [form] = Form.useForm<WorkValues>();
  const [pending, start] = useTransition();
  const status = tourStatus(tour);
  const isOwner = tour.technician_id === me.id;
  const canEdit = me.canEdit && (me.isAdmin || (status !== "confirmed" && (!me.isTechnician || isOwner)));
  const canEditBasic = canEdit && !me.isTechnician;
  const fromCard = !!tour.card_item_id; // tour từ thẻ liệu trình: khách + dịch vụ cố định theo thẻ
  // Danh sách khách chỉ tải khi ô chọn khách hiện ra; luôn có khách của tour để ô không trống lúc chờ.
  const picked = usePickCustomers(canEditBasic && !fromCard);
  const customerOptions = useMemo(() => {
    const current = { id: tour.customer_id, full_name: tour.customer?.full_name ?? "", phone: tour.customer?.phone ?? "" };
    return (picked.some((c) => c.id === current.id) ? picked : [current, ...picked])
      .map((c) => ({ value: c.id, label: [c.full_name, c.phone].filter(Boolean).join(" · ") }));
  }, [picked, tour.customer_id, tour.customer]);
  const canClaim = me.canEdit && me.isTechnician && status === "pending";
  // Master không sửa trường nào trong form (ảnh / ghi chú tự lưu) → không có nút Lưu, footer chỉ còn Trả tour.
  const hasFields = canEditBasic || me.isAdmin;
  // Master người Việt: tiền luôn là VND; người khác theo ngôn ngữ.
  const fmtMoney = useMoney();
  const money = me.isTechnician ? toVnd : fmtMoney;
  const done = t("saved");
  const failed = t("saveError");

  const save = (confirm?: boolean) => start(async () => {
    let values: WorkValues;
    try { values = await form.validateFields(); } catch { return; }
    const patch: TourPatch = {};
    if (canEditBasic) Object.assign(patch, { tour_date: values.tour_date, tour_time: values.tour_time || null },
      fromCard ? {} : { customer_id: values.customer_id, service_id: values.service_id });
    if (me.isAdmin && (values.technician_id ?? null) !== tour.technician_id) patch.technician_id = values.technician_id ?? null;
    // Không đổi gì (vd. Master chỉ mở rồi lưu) → bỏ qua, schema không nhận patch rỗng.
    if (canEdit && Object.keys(patch).length && !(await runAction(updateTour(tour.id, patch), done, failed))) return;
    if (confirm === undefined) { onClose(); return; }
    if (await runAction(confirmTour(tour.id, confirm), confirm ? t("confirmedToast") : t("unconfirmedToast"), failed)) onClose();
  });

  const savePhotos = (field: TourImageField) => (next: string[]) =>
    runAction(updateTour(tour.id, { [field]: next }), t("photoSaved"), failed);

  const footerExtra = <>
    {canClaim ? <Button type="primary" loading={pending} onClick={() => start(async () => {
      await runAction(claimTour(tour.id), t("claimed"), failed);
    })}>{t("claim")}</Button> : null}
    {me.isAdmin && status !== "pending" ? (status === "confirmed"
      ? <Button icon={<Undo2 className="size-4" />} disabled={pending} onClick={() => save(false)}>{t("unconfirm")}</Button>
      : <Button icon={<CheckCircle2 className="size-4" />} disabled={pending} onClick={() => save(true)}>{t("confirm")}</Button>) : null}
    {isOwner && status === "claimed" ? <ConfirmAction title={t("releaseTitle")} okText={t("release")} cancelText={t("cancel")}
      onConfirm={async () => { if (await runAction(releaseTour(tour.id), t("released"), failed)) onClose(); }}>
      <Button danger disabled={pending}>{t("release")}</Button>
    </ConfirmAction> : null}
  </>;

  return <FormDrawer open onClose={onClose} pending={pending} width={520} beside={beside} footerExtra={footerExtra}
    title={<span className="flex items-center gap-2">{tour.customer?.full_name ?? t("title")} <TourStatusTag tour={tour} /></span>}
    submitText={t("save")} onSubmit={canEdit && hasFields ? () => save() : undefined}>
    <Form form={form} layout="vertical" requiredMark={false} disabled={!canEdit || pending}
      initialValues={{
        tour_date: tour.tour_date, tour_time: hhmm(tour.tour_time) ?? "", customer_id: tour.customer_id, service_id: tour.service_id,
        technician_id: tour.technician_id ?? undefined,
      }}>
      {canEditBasic && !fromCard ? <>
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="tour_date" label={t("date")} rules={[{ required: true, message: t("required") }]}>
            <DatePicker allowClear={false} />
          </Form.Item>
          <Form.Item name="tour_time" label={t("time")}>
            <TimePicker placeholder={t("timePlaceholder")} />
          </Form.Item>
        </div>
        <Form.Item name="service_id" label={t("service")} rules={[{ required: true, message: t("required") }]}>
          <Select showSearch={{ optionFilterProp: "label" }} options={serviceOptions(services, tour.service_id)} />
        </Form.Item>
        <Form.Item name="customer_id" label={t("customer")} rules={[{ required: true, message: t("required") }]}>
          <Select showSearch={{ optionFilterProp: "label" }} options={customerOptions} />
        </Form.Item>
      </> : <dl className="mb-4 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">{t("date")}</dt>
        <dd>{canEditBasic ? <div className="flex gap-2">
          <Form.Item name="tour_date" noStyle><DatePicker allowClear={false} className="flex-1" /></Form.Item>
          <Form.Item name="tour_time" noStyle><TimePicker placeholder={t("timePlaceholder")} className="w-28" /></Form.Item>
        </div> : [dayjs(tour.tour_date).format("DD/MM/YYYY"), hhmm(tour.tour_time)].filter(Boolean).join(" ")}</dd>
        <dt className="text-muted-foreground">{t("customer")}</dt>
        <dd>{tour.customer?.full_name} {tour.customer?.phone ? <a href={`tel:${tour.customer.phone}`} className="text-muted-foreground">· {tour.customer.phone}</a> : null}</dd>
        <dt className="text-muted-foreground">{t("service")}</dt>
        {/* Loại chọn 1 lần khi Tạo tour từ thẻ — ở đây chỉ xem. */}
        <dd>{services.find((x) => x.id === tour.service_id)?.name ?? "—"}
          {tour.service_detail ? <span className="text-muted-foreground"> · {kindText(t, tour)}</span> : null}</dd>
        {!me.isAdmin && tour.technician_id !== me.id
          ? <><dt className="text-muted-foreground">{t("technician")}</dt><dd>{staffName(staff, tour.technician_id)}</dd></> : null}
      </dl>}

      {me.isAdmin ? <Form.Item name="technician_id" label={t("technician")}>
        <Select allowClear showSearch={{ optionFilterProp: "title" }} placeholder={t("unassigned")}
          options={staffOptions(staff, tour.technician_id, TECHNICIAN_DEPARTMENTS)} />
      </Form.Item> : null}

      {/* Hoá đơn chỉ xem (giá bán lấy từ thẻ khi tạo tour) — thanh toán thu ở thẻ liệu trình. */}
      {canClaim ? null : <Form.Item label={t("packagePrice")}>
        <span className="tabular-nums">{tour.bill_amount == null ? "—" : money(tour.bill_amount)}</span>
        <div className="text-xs text-muted-foreground tabular-nums">{t("commission")}: {money(tourCommission(tour))}</div>
      </Form.Item>}
    </Form>

    {/* 3 loại ảnh 1 hàng: mỗi loại 1 ô (ảnh đầu + badge +N). */}
    {status !== "pending" ? <div className="grid grid-cols-3 items-end gap-3">
      <PhotoField kind="tour" label={t("beforePhotos")} capture value={tour.before_images} disabled={!canEdit} onChange={savePhotos("before_images")} />
      <PhotoField kind="tour" label={t("afterPhotos")} capture value={tour.after_images} disabled={!canEdit} onChange={savePhotos("after_images")} />
      <PhotoField kind="tour" label={t("extraPhotos")} value={tour.extra_images} disabled={!canEdit} onChange={savePhotos("extra_images")} />
    </div> : null}

    {/* Ghi chú ngay sau ảnh (việc Master làm tại chỗ), thẻ liệu trình dài để cuối. */}
    <Section title={t("note")} className="mt-6">
      <NotesPanel notes={tour.notes} staff={staff} autoFocus={false}
        onAdd={canEdit ? (input) => addTourNote(tour.id, input) : undefined}
        canDelete={(n) => canEdit && !!n.id && n.by_id === me.id}
        onDelete={(n) => n.id ? deleteTourNote(tour.id, n.id) : Promise.resolve({})} />
    </Section>

    {card ? <Section title={t("cardSection")} className="mt-6">{card}</Section> : null}
    <TourHistory tour={tour} services={services} staff={staff} />
  </FormDrawer>;
}
