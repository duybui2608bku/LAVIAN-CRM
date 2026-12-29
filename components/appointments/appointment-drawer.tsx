"use client";

import { useTransition } from "react";
import { Button, ConfigProvider, Form, Input, Select } from "antd";
import { ShoppingCart } from "lucide-react";
import { useTranslations } from "next-intl";
import { addAppointmentNote, deleteAppointmentNote, patchAppointment, patchCustomerAddress } from "@/app/(app)/appointments/actions";
import { AppointmentDate } from "@/components/appointments/appointment-date";
import { useSalesNotes } from "@/components/appointments/status-tags";
import type { AppointmentStaff } from "@/types/appointment";
import { CardPanel, type CardMe } from "@/components/cards/card-drawer";
import { shownVisitStatus } from "@/lib/appointments";
import { isSoldCard } from "@/lib/cards";
import { canSellAt, confirmStatus, isArrived } from "@/lib/kpi";
import { useMoney } from "@/hooks/use-money";
import { StatusTag } from "@/components/common/cells";
import { NotesPanel } from "@/components/common/notes";
import { RegionSelect } from "@/components/common/region-select";
import { useCurrentUserId } from "@/components/common/permissions";
import { FormDrawer } from "@/components/common/form-drawer";
import { Section } from "@/components/common/section";
import { SourceIcon } from "@/components/common/source-icon";
import { staffName, staffOptions } from "@/components/common/user-avatar";
import { toast } from "@/lib/toast";
import {
  BOOKING_STATUS_COLORS, NO_PURCHASE_REASONS, VISIT_STATUSES, type Appointment, type AppointmentCustomer, type AppointmentPatch, type VisitStatus,
} from "@/types/appointment";
import type { TreatmentCard } from "@/types/card";
import type { Service } from "@/types/service";
import type { Tour } from "@/types/tour";
import { SALES_DEPARTMENTS, TECHNICIAN_DEPARTMENTS } from "@/types/user";

// Trường drawer sửa được (bảng chỉ xem) — gửi lên server chỉ những trường đã đổi. Dịch vụ / tiền nằm ở thẻ liệu trình.
// Nhóm dịch vụ + Xác nhận lịch do Telesales nhập → không sửa ở đây (theo sếp).
const FIELDS = ["scheduled_at", "visit_status", "no_purchase_reason", "no_purchase_note", "sales_id", "technician_id"] as const satisfies readonly (keyof AppointmentPatch)[];
// Địa chỉ là của khách (customers) — lưu riêng qua patchCustomerAddress.
type Address = { region_code: string | null; address_detail: string | null };
type Values = Pick<Appointment, (typeof FIELDS)[number]> & Address;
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
  /** Bán thẻ cho lịch này (`patch` = thay đổi chưa lưu ở drawer, cha lưu trước khi tạo thẻ); không truyền = không có quyền bán. */
  onSellCard?: (patch: AppointmentPatch) => void;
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
  const fmtMoney = useMoney();
  const t = useTranslations("appointments");
  const tc = useTranslations("customers");
  const me = useCurrentUserId();
  const salesNotes = useSalesNotes();
  const [form] = Form.useForm<Values>();
  const [pending, start] = useTransition();
  // Trạng thái đang chọn (chưa lưu) — chọn "Đã đến" là bật nút Bán thẻ ngay.
  const visitStatus = Form.useWatch("visit_status", form) ?? a.visit_status;
  const noPurchaseReason = Form.useWatch("no_purchase_reason", form);
  const sold = !!card && isSoldCard(card);
  // Chỉ những trường đã đổi so với lịch đã lưu.
  const changes = (values: Values) => Object.fromEntries(FIELDS
    .map((f) => [f, values[f] ?? null] as const)
    .filter(([f, v]) => JSON.stringify(v) !== JSON.stringify(a[f] ?? null))) as AppointmentPatch;
  // Địa chỉ khách đã đổi → giá trị mới; không đổi → null.
  const addressChange = (values: Values): Address | null => {
    const next = { region_code: values.region_code || null, address_detail: values.address_detail?.trim() || null };
    return customer && (next.region_code !== (customer.region_code || null) || next.address_detail !== (customer.address_detail || null))
      ? next : null;
  };
  const saveAddress = async (address: Address | null) => {
    if (!address || !customer) return true;
    const result = await patchCustomerAddress(customer.id, address);
    if (result.error) toast.error(result.error);
    return !result.error;
  };
  const submit = (values: Values) => {
    const patch = changes(values);
    const address = addressChange(values);
    if (!Object.keys(patch).length && !address) return onClose();
    start(async () => {
      try {
        if (!(await saveAddress(address))) return;
        if (Object.keys(patch).length) {
          const result = await patchAppointment(a.id, patch);
          if (result.error) return void toast.error(result.error);
        }
        toast.success(t("saved")); onClose();
      } catch { toast.error(t("saveError")); }
    });
  };
  // Mở giỏ Bán thẻ: thay đổi lịch chưa lưu (vd vừa chọn "Đã đến") gửi kèm → lưu lúc xác nhận bán; địa chỉ đổi thì lưu trước.
  const sellCard = onSellCard && (() => form.validateFields().then((values) => start(async () => {
    try {
      if (await saveAddress(addressChange(values))) onSellCard(changes(values));
    } catch { toast.error(t("saveError")); }
  }), () => {}));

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
      initialValues={{ ...Object.fromEntries(FIELDS.map((f) => [f, a[f]])),
        region_code: customer?.region_code ?? "", address_detail: customer?.address_detail ?? "" }}>
      {/* Không tiêu đề mục, mỗi field 1 hàng (theo sếp): ngày giờ · status · nhân sự · thẻ liệu trình. */}
      <Form.Item name="scheduled_at" label={t("date")} trigger="onSave" rules={[{ required: true, message: t("chooseDate") }]}>
        <AppointmentDate className="w-full" onSave={() => {}} />
      </Form.Item>
      {/* Status: Sales/admin đổi mọi trạng thái; Master chỉ chọn được Đã thực hiện. */}
      <Form.Item name="visit_status" label={t("confirmation")}>
        <Select disabled={!visitChoices.length} options={VISIT_STATUSES.map((value) => ({
          value, label: t(`visitStatus.${shownVisitStatus({ visit_status: value, has_card: sold })}`), disabled: value !== a.visit_status && (!visitChoices.includes(value) || (value === "no_purchase" && sold)),
        }))} />
      </Form.Item>
      {visitStatus === "no_purchase" ? <>
        <Form.Item name="no_purchase_reason" label={t("noPurchaseReasonLabel")} rules={[{ required: true, message: t("rule.noPurchaseNeedsReason") }]}>
          <Select disabled={!visitChoices.includes("no_purchase")} placeholder={t("choose")}
            options={NO_PURCHASE_REASONS.map((value) => ({ value, label: t(`noPurchaseReason.${value}`) }))} />
        </Form.Item>
        <Form.Item name="no_purchase_note" label={t("noPurchaseNote")} dependencies={["no_purchase_reason"]}
          rules={[{ max: 500 }, { required: noPurchaseReason === "other", whitespace: true, message: t("rule.otherNeedsNote") }]}>
          <Input.TextArea disabled={!visitChoices.includes("no_purchase")} autoSize={{ minRows: 1, maxRows: 4 }} />
        </Form.Item>
      </> : null}

      <Form.Item label={t("staff")}>
        {staffName(staff, a.staff_id)}
      </Form.Item>
      {/* Sales bắt buộc — chưa chọn thì không lưu được. */}
      <Form.Item name="sales_id" label={t("sales")} rules={[{ required: true, message: t("rule.salesRequired") }]}>
        <Select showSearch={{ optionFilterProp: "title" }} placeholder={t("choose")}
          options={staffOptions(staff, a.sales_id, SALES_DEPARTMENTS)} />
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
          options={staffOptions(staff, a.technician_id, TECHNICIAN_DEPARTMENTS)} />
      </Form.Item>

      {/* Địa chỉ khách — sửa ngay ở đây, lưu vào hồ sơ khách. */}
      <Form.Item name="region_code" label={tc("region")}>
        <RegionSelect provinceLabel={tc("province")} cityLabel={tc("city")} />
      </Form.Item>
      <Form.Item name="address_detail" label={tc("addressDetail")} rules={[{ max: 500 }]}>
        <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} />
      </Form.Item>

      {/* Thẻ liệu trình: "Chi tiết thẻ" sổ xuống ngay dưới (thu tiền / tour / hoàn / in). Quyền theo cards.edit,
          không theo quyền sửa lịch → bỏ disabled của Form cho khung thẻ. */}
      <div className="mb-6"><ConfigProvider componentDisabled={false}>
        {card ? <CardPanel card={card} tours={cardTours} services={services} staff={staff} me={cardMe} beside={WIDTH} />
          : <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-3">
            <div>
              <div className="text-xs text-muted-foreground">{t("deposit")}</div>
              <div className="font-medium tabular-nums">{fmtMoney(deposit)}</div>
            </div>
            {sellCard ? <Button icon={<ShoppingCart className="size-4" />} disabled={!canSellAt(visitStatus)} loading={pending}
              title={canSellAt(visitStatus) ? undefined : t(isArrived(visitStatus) ? "sellCardNoPurchase" : "sellCardNeedsArrival")} onClick={sellCard}>{t("sellCard")}</Button> : null}
          </div>}
      </ConfigProvider></div>
    </Form>

    {/* Ghi chú Sales: soạn + timeline ngay trong drawer (ngoài Form → không bị khoá khi đang lưu lịch). */}
    <Section title={t("sectionNote")}>
      <NotesPanel notes={salesNotes(a)} staff={staff} autoFocus={false}
        onAdd={canEdit ? (input) => addAppointmentNote(a.id, "sales_notes", input) : undefined}
        canDelete={(n) => canEdit && !!n.id && n.by_id === me}
        onDelete={(n) => n.id ? deleteAppointmentNote(a.id, "sales_notes", n.id) : Promise.resolve({})} />
    </Section>
  </FormDrawer>;
}
