"use client";

import { useTransition } from "react";
import { Button, ConfigProvider, Form, Select } from "antd";
import { PanelRightOpen, ShoppingCart } from "lucide-react";
import { useTranslations } from "next-intl";
import { addAppointmentNote, deleteAppointmentNote, patchAppointment } from "@/app/(app)/appointments/actions";
import { AppointmentDate } from "@/components/appointments/appointment-date";
import { type AppointmentStaff } from "@/components/appointments/appointments-manager";
import { CardPanel, type CardMe } from "@/components/cards/card-drawer";
import { confirmStatus, isArrived } from "@/lib/kpi";
import { formatRupiah } from "@/lib/currency";
import { StatusTag } from "@/components/common/cells";
import { NotesPanel } from "@/components/common/notes";
import { useCurrentUserId } from "@/components/common/permissions";
import { FormDrawer } from "@/components/common/form-drawer";
import { Section } from "@/components/common/section";
import { SourceIcon } from "@/components/common/source-icon";
import { staffName, staffOptions } from "@/components/common/user-avatar";
import { toast } from "@/lib/toast";
import {
  BOOKING_STATUS_COLORS, VISIT_STATUSES, type Appointment, type AppointmentCustomer, type AppointmentPatch, type VisitStatus,
} from "@/types/appointment";
import type { TreatmentCard } from "@/types/card";
import type { Service } from "@/types/service";
import type { Tour } from "@/types/tour";

// Trường drawer sửa được — gửi lên server chỉ những trường đã đổi. Dịch vụ / tiền nằm ở thẻ liệu trình (cột Thẻ trên bảng).
const FIELDS = ["scheduled_at", "visit_status", "sales_id", "technician_id"] as const satisfies readonly (keyof AppointmentPatch)[];
type Values = Pick<Appointment, (typeof FIELDS)[number]>;
const WIDTH = 560;

type Props = {
  appointment: Appointment;
  customer: AppointmentCustomer | undefined;
  staff: AppointmentStaff[];
  canEdit: boolean;
  /** Status được chọn (Sales/admin: tất cả; Master: chỉ Đã thực hiện; rỗng = không đổi được). */
  visitChoices: VisitStatus[];
  /** Thẻ liệu trình bán ở lịch này (chưa huỷ). */
  card: TreatmentCard | undefined;
  /** Tour của thẻ (đếm buổi đã dùng). */
  cardTours: Tour[];
  services: Service[];
  /** Cọc chưa trừ vào thẻ nào của khách (hiện khi lịch chưa có thẻ). */
  deposit: number;
  /** Quyền thẻ (cards.edit / huỷ / tour) — chi tiết thẻ sổ xuống ngay trong drawer này. */
  cardMe: CardMe;
  /** Bán thẻ cho lịch này; không truyền = không có quyền bán. */
  onSellCard?: () => void;
  onViewInfo: (customer: AppointmentCustomer) => void;
  onClose: () => void;
};

/** Drawer sửa 1 lịch hẹn ở Sales Management (bấm tên khách) — theo mẫu của sếp. */
export function AppointmentDrawer({ appointment, ...props }: Omit<Props, "appointment"> & { appointment: Appointment | null }) {
  // key theo lịch → mỗi lần mở là form mới (không giữ giá trị của lịch trước).
  return appointment ? <AppointmentDrawerBody key={appointment.id} appointment={appointment} {...props} /> : null;
}

function AppointmentDrawerBody({
  appointment: a, customer, staff, canEdit, visitChoices, card, cardTours, services, deposit, cardMe, onSellCard, onViewInfo, onClose,
}: Props) {
  const t = useTranslations("appointments");
  const me = useCurrentUserId();
  const [form] = Form.useForm<Values>();
  const [pending, start] = useTransition();
  const submit = (values: Values) => {
    const patch = Object.fromEntries(FIELDS
      .map((f) => [f, values[f] ?? null] as const)
      .filter(([f, v]) => JSON.stringify(v) !== JSON.stringify(a[f] ?? null))) as AppointmentPatch;
    if (!Object.keys(patch).length) return onClose();
    start(async () => {
      try {
        const result = await patchAppointment(a.id, patch);
        if (result.error) return void toast.error(result.error);
        toast.success(t("saved")); onClose();
      } catch { toast.error(t("saveError")); }
    });
  };

  // push={false}: drawer con (Thêm dịch vụ, Tour) mở trong thẻ không đẩy drawer này sang trái.
  return <FormDrawer open onClose={onClose} pending={pending} width={WIDTH} push={false} submitText={t("saveUpdate")}
    onSubmit={canEdit ? () => form.submit() : undefined}
    title={<div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{customer?.full_name}</span>
          <StatusTag color={BOOKING_STATUS_COLORS[confirmStatus(a)]} label={t(`bookingStatus.${confirmStatus(a)}`)} className="font-normal" />
        </span>
        {/* Dòng phụ: icon nguồn + SĐT (khách IG chưa có SĐT → username IG). */}
        {customer && (customer.source || customer.phone || customer.instagram_username)
          ? <div className="mt-1 flex items-center gap-1.5 text-sm font-normal text-muted-foreground tabular-nums">
            {customer.source ? <SourceIcon source={customer.source} className="size-4" /> : null}
            <span className="truncate">{customer.phone || customer.instagram_username}</span>
          </div> : null}
      </div>
      {customer && <Button type="text" size="small" aria-label={t("viewInfo")} title={t("viewInfo")}
        icon={<PanelRightOpen className="size-4" />} onClick={() => onViewInfo(customer)} />}
    </div>}>
    {/* component={false}: không render <form> → form thu tiền trong thẻ không bị lồng form; lưu qua form.submit(). */}
    <Form form={form} component={false} layout="vertical" disabled={!canEdit || pending} onFinish={submit} requiredMark={false}
      initialValues={Object.fromEntries(FIELDS.map((f) => [f, a[f]]))}>
      <Section title={t("sectionBooking")}>
        <div className="grid grid-cols-2 gap-x-4 max-sm:grid-cols-1">
          <Form.Item name="scheduled_at" label={t("date")} trigger="onSave" rules={[{ required: true, message: t("chooseDate") }]}>
            <AppointmentDate className="w-full" onSave={() => {}} />
          </Form.Item>
          {/* Status: Sales/admin đổi mọi trạng thái; Master chỉ chọn được Đã thực hiện. */}
          <Form.Item name="visit_status" label={t("confirmation")}>
            <Select disabled={!visitChoices.length} options={VISIT_STATUSES.map((value) => ({
              value, label: t(`visitStatus.${value}`), disabled: value !== a.visit_status && !visitChoices.includes(value),
            }))} />
          </Form.Item>
        </div>
      </Section>

      <Section title={t("sectionStaff")}>
        {/* Telesales · Sales · Master cùng 1 hàng (điện thoại: xếp dọc). */}
        <div className="grid grid-cols-3 gap-x-4 max-sm:grid-cols-1">
          <Form.Item label={t("staff")}>
            {staffName(staff, a.staff_id)}
          </Form.Item>
          <Form.Item name="sales_id" label={t("sales")}>
            <Select allowClear showSearch={{ optionFilterProp: "title" }} placeholder={t("choose")}
              options={staffOptions(staff, a.sales_id, ["sales"])} />
          </Form.Item>
          {/* E3: Đã thực hiện cần Master; Đang thực hiện cần Master hoặc Sales. */}
          <Form.Item name="technician_id" label={t("master")} dependencies={["visit_status", "sales_id"]} rules={[{
            validator: (_, v?: string | null) => {
              const status = form.getFieldValue("visit_status");
              if (!v && status === "done") return Promise.reject(new Error(t("rule.doneNeedsMaster")));
              if (!v && status === "in_progress" && !form.getFieldValue("sales_id")) return Promise.reject(new Error(t("rule.inProgressNeedsStaff")));
              return Promise.resolve();
            },
          }]}>
            <Select allowClear showSearch={{ optionFilterProp: "title" }} placeholder={t("unassigned")}
              options={staffOptions(staff, a.technician_id, ["technician"])} />
          </Form.Item>
        </div>
      </Section>

      {/* Thẻ liệu trình: "Chi tiết thẻ" sổ xuống ngay dưới (thu tiền / tour / hoàn / in). Quyền theo cards.edit,
          không theo quyền sửa lịch → bỏ disabled của Form cho khung thẻ. */}
      <Section title={t("sectionCard")} className="mb-6"><ConfigProvider componentDisabled={false}>
        {card ? <CardPanel card={card} tours={cardTours} services={services} staff={staff} me={cardMe} beside={WIDTH} />
          : <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-3">
            <div>
              <div className="text-xs text-muted-foreground">{t("deposit")}</div>
              <div className="font-medium tabular-nums">{formatRupiah(deposit)}</div>
            </div>
            {onSellCard ? <Button icon={<ShoppingCart className="size-4" />} disabled={!isArrived(a.visit_status)}
              title={isArrived(a.visit_status) ? undefined : t("sellCardNeedsArrival")} onClick={onSellCard}>{t("sellCard")}</Button> : null}
          </div>}
      </ConfigProvider></Section>
    </Form>

    {/* Ghi chú Sales: soạn + timeline ngay trong drawer (ngoài Form → không bị khoá khi đang lưu lịch). */}
    <Section title={t("sectionNote")}>
      <NotesPanel notes={a.sales_notes} staff={staff} autoFocus={false}
        onAdd={canEdit ? (input) => addAppointmentNote(a.id, "sales_notes", input) : undefined}
        canDelete={(n) => canEdit && !!n.id && n.by_id === me}
        onDelete={(n) => n.id ? deleteAppointmentNote(a.id, "sales_notes", n.id) : Promise.resolve({})} />
    </Section>
  </FormDrawer>;
}
