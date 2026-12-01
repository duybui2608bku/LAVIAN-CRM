"use client";

import { useTransition } from "react";
import { Button, ConfigProvider, Form, Select } from "antd";
import { ShoppingCart } from "lucide-react";
import { useTranslations } from "next-intl";
import { addAppointmentNote, deleteAppointmentNote, patchAppointment } from "@/app/(app)/appointments/actions";
import { AppointmentDate } from "@/components/appointments/appointment-date";
import { type AppointmentStaff } from "@/components/appointments/appointments-manager";
import { CardPanel, type CardMe } from "@/components/cards/card-drawer";
import { confirmStatus, isArrived, type ConfirmStatus } from "@/lib/kpi";
import { formatRupiah } from "@/lib/currency";
import { StatusTag } from "@/components/common/cells";
import { NotesPanel } from "@/components/common/notes";
import { useCurrentUserId } from "@/components/common/permissions";
import { FormDrawer } from "@/components/common/form-drawer";
import { Section } from "@/components/common/section";
import { useServiceGroups } from "@/components/common/service-groups";
import { SourceIcon } from "@/components/common/source-icon";
import { staffName, staffOptions } from "@/components/common/user-avatar";
import { toast } from "@/lib/toast";
import {
  BOOKING_STATUS_COLORS, BOOKING_STATUSES, VISIT_STATUSES, type Appointment, type AppointmentCustomer, type AppointmentPatch, type VisitStatus,
} from "@/types/appointment";
import type { TreatmentCard } from "@/types/card";
import type { Service } from "@/types/service";
import type { Tour } from "@/types/tour";

// Trường drawer sửa được (bảng chỉ xem) — gửi lên server chỉ những trường đã đổi. Dịch vụ / tiền nằm ở thẻ liệu trình.
const FIELDS = ["scheduled_at", "visit_status", "service_categories", "sales_id", "technician_id"] as const satisfies readonly (keyof AppointmentPatch)[];
// Xác nhận lịch dạng 4 trạng thái (Huỷ / Đổi lịch server ghi vào visit_status; visit_status gửi kèm thắng).
type Values = Pick<Appointment, (typeof FIELDS)[number]> & { booking_confirm: ConfirmStatus };
/** Rộng drawer lịch hẹn — drawer Bán thẻ mở từ đây đặt sát bên trái (`beside`). */
export const APPOINTMENT_DRAWER_WIDTH = 560;
const WIDTH = APPOINTMENT_DRAWER_WIDTH;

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
  onClose: () => void;
};

/** Drawer sửa 1 lịch hẹn ở Sales Management (bấm tên khách) — theo mẫu của sếp. */
export function AppointmentDrawer({ appointment, ...props }: Omit<Props, "appointment"> & { appointment: Appointment | null }) {
  // key theo lịch → mỗi lần mở là form mới (không giữ giá trị của lịch trước).
  return appointment ? <AppointmentDrawerBody key={appointment.id} appointment={appointment} {...props} /> : null;
}

function AppointmentDrawerBody({
  appointment: a, customer, staff, canEdit, visitChoices, card, cardTours, services, deposit, cardMe, onSellCard, onClose,
}: Props) {
  const t = useTranslations("appointments");
  const groups = useServiceGroups();
  const me = useCurrentUserId();
  const [form] = Form.useForm<Values>();
  const [pending, start] = useTransition();
  const submit = (values: Values) => {
    const patch = Object.fromEntries(FIELDS
      .map((f) => [f, values[f] ?? null] as const)
      .filter(([f, v]) => JSON.stringify(v) !== JSON.stringify(a[f] ?? null))) as AppointmentPatch;
    if (values.booking_confirm !== confirmStatus(a)) patch.booking_confirm = values.booking_confirm;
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
    title={<div className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="truncate">{customer?.full_name}</span>
        <StatusTag color={BOOKING_STATUS_COLORS[confirmStatus(a)]} label={t(`bookingStatus.${confirmStatus(a)}`)} className="font-normal" />
      </div>
      {/* Dưới tên: icon nguồn + SĐT (khách IG chưa có SĐT → username IG). */}
      {customer && (customer.source || customer.phone || customer.instagram_username)
        ? <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm font-normal text-muted-foreground tabular-nums">
          {customer.source ? <SourceIcon source={customer.source} className="size-4" /> : null}
          <span className="truncate">{customer.phone || customer.instagram_username}</span>
        </div> : null}
    </div>}>
    {/* component={false}: không render <form> → form thu tiền trong thẻ không bị lồng form; lưu qua form.submit(). */}
    <Form form={form} component={false} layout="vertical" disabled={!canEdit || pending} onFinish={submit} requiredMark={false}
      initialValues={{ ...Object.fromEntries(FIELDS.map((f) => [f, a[f]])), booking_confirm: confirmStatus(a) }}>
      {/* Không tiêu đề mục (theo sếp): ngày giờ + status · nhân sự · thẻ liệu trình xếp liền nhau. */}
      <div className="grid grid-cols-2 gap-x-4 max-sm:grid-cols-1">
        <Form.Item name="scheduled_at" label={t("date")} trigger="onSave" rules={[{ required: true, message: t("chooseDate") }]}>
          <AppointmentDate className="w-full" onSave={() => {}} />
        </Form.Item>
        <Form.Item name="service_categories" label={t("serviceCategories")}>
          <Select mode="multiple" allowClear placeholder={t("addCategory")} options={groups.options} />
        </Form.Item>
        <Form.Item name="booking_confirm" label={t("bookingConfirm")}>
          <Select options={BOOKING_STATUSES.map((value) => ({ value, label: t(`bookingStatus.${value}`) }))} />
        </Form.Item>
        {/* Status: Sales/admin đổi mọi trạng thái; Master chỉ chọn được Đã thực hiện. */}
        <Form.Item name="visit_status" label={t("confirmation")}>
          <Select disabled={!visitChoices.length} options={VISIT_STATUSES.map((value) => ({
            value, label: t(`visitStatus.${value}`), disabled: value !== a.visit_status && !visitChoices.includes(value),
          }))} />
        </Form.Item>
      </div>

      {/* Telesales · Sales · Master cùng 1 hàng (điện thoại: xếp dọc). */}
      <div className="grid grid-cols-3 gap-x-4 max-sm:grid-cols-1">
        <Form.Item label={t("staff")}>
          {staffName(staff, a.staff_id)}
        </Form.Item>
        {/* Sales bắt buộc — chưa chọn thì không lưu được. */}
        <Form.Item name="sales_id" label={t("sales")} rules={[{ required: true, message: t("rule.salesRequired") }]}>
          <Select showSearch={{ optionFilterProp: "title" }} placeholder={t("choose")}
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

      {/* Thẻ liệu trình: "Chi tiết thẻ" sổ xuống ngay dưới (thu tiền / tour / hoàn / in). Quyền theo cards.edit,
          không theo quyền sửa lịch → bỏ disabled của Form cho khung thẻ. */}
      <div className="mb-6"><ConfigProvider componentDisabled={false}>
        {card ? <CardPanel card={card} tours={cardTours} services={services} staff={staff} me={cardMe} beside={WIDTH} />
          : <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-3">
            <div>
              <div className="text-xs text-muted-foreground">{t("deposit")}</div>
              <div className="font-medium tabular-nums">{formatRupiah(deposit)}</div>
            </div>
            {onSellCard ? <Button icon={<ShoppingCart className="size-4" />} disabled={!isArrived(a.visit_status)}
              title={isArrived(a.visit_status) ? undefined : t("sellCardNeedsArrival")} onClick={onSellCard}>{t("sellCard")}</Button> : null}
          </div>}
      </ConfigProvider></div>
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
