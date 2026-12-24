"use client";

import { useState, useTransition } from "react";
import { Form, Input, Select } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";

import { addCustomerNote, createCustomer, updateCustomer } from "@/app/(app)/customers/actions";
import { AppointmentDate, nowMinute } from "@/components/appointments/appointment-date";
import { StatusTag } from "@/components/common/cells";
import { ClearableSelect, type SelectOption } from "@/components/common/clearable-select";
import { DatePicker } from "@/components/common/date-picker";
import { FormDrawer } from "@/components/common/form-drawer";
import { ImageUpload } from "@/components/common/image-upload";
import { MoneyInput } from "@/components/common/money-input";
import { NotesPanel } from "@/components/common/notes";
import { useCan } from "@/components/common/permissions";
import { RegionSelect } from "@/components/common/region-select";
import { Section } from "@/components/common/section";
import { useServiceGroups } from "@/components/common/service-groups";
import { staffOptions } from "@/components/common/user-avatar";
import { SourceField } from "@/components/customers/source-field";
import { ReferrerSelect } from "@/components/referrals/referrer-select";
import { CONVERTED_STATUS, isFollowUpStage, MANUAL_STAGES, needsServiceGroup, OTHER_SOURCE, phoneOptional } from "@/lib/customer-options";
import { optionLabel } from "@/lib/customers";
import { formatPhone, isValidPhone, normalizePhone } from "@/lib/phone";
import { toast } from "@/lib/toast";
import type { AppointmentStaff } from "@/types/appointment";
import type { Customer, CustomerInput, EnumKind, EnumOption } from "@/types/customer";

type Values = {
  full_name: string;
  phone: string;
  social_name?: string;
  source?: string;
  stage: string;
  rating?: string;
  staff_id?: string;
  first_contact?: string;
  deposit_amount?: number | null;
  payment_confirm_url?: string | null;
  region_code?: string;
  address_detail?: string;
  follow_up_at?: string | null;
  service_categories?: string[];
  potential_status?: string;
  referrer_id?: string | null;
};

/** Drawer thêm / sửa khách — dùng chung: Khách hàng và Khách tiềm năng. */
export function CustomerDialog({
  open,
  editing,
  lockStage,
  staff,
  options,
  potentialStatus,
  withNotes,
  onClose,
}: {
  open: boolean;
  editing: Customer | null;
  /** Hiện khối Ghi chú Telesales (soạn + lịch sử) cuối drawer khi sửa khách. */
  withNotes?: boolean;
  /** Trang Quản lý khách hàng: thêm ô Trạng thái; chọn "Chuyển đổi đặt lịch" → lưu xong gọi `onConvert` (mở form tạo lịch). */
  potentialStatus?: { label: string; options: SelectOption[]; onConvert: (id: string) => void };
  /** Sửa khách ở trang lọc theo stage → không đổi stage (tạo mới vẫn chọn được). */
  lockStage?: boolean;
  staff: AppointmentStaff[];
  options: EnumOption[];
  onClose: () => void;
}) {
  const groups = useServiceGroups();
  const t = useTranslations("customers");
  const tr = useTranslations("referrals");
  const locale = useLocale();
  const canEdit = useCan()("customers.edit");
  const [form] = Form.useForm<Values>();
  const stage = Form.useWatch("stage", form);
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false); // ảnh chuyển khoản đang tải → chưa cho lưu
  // Sửa ở trang lọc theo stage (Quản lý khách hàng / Đặt lịch): tên, SĐT, tên MXH, stage chỉ xem
  // (hiện 1 hàng trên tiêu đề) — muốn sửa vào trang Khách hàng.
  const locked = lockStage && !!editing;
  // Khách có hội thoại SMAX: nguồn theo hội thoại, không sửa tay.
  const editSource = !locked && !editing?.thread_link;
  const oldSource = editing ? editing.source ?? OTHER_SOURCE : undefined; // khách mới: bắt buộc chọn, không mặc định
  const source = Form.useWatch("source", form);
  const stageOpt = options.find((o) => o.kind === "stage" && o.value === editing?.stage);

  // Option cho Select trong form: active + giá trị hiện tại (kể cả inactive).
  const selectOptions = (kind: EnumKind, current?: string | null): SelectOption[] =>
    options
      .filter((o) => o.kind === kind && (o.is_active || o.value === current))
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((o) => ({ value: o.value, label: optionLabel(o, locale) }));

  const onFinish = (v: Values) =>
    start(async () => {
      // "Chuyển đổi đặt lịch" không lưu thẳng — giữ trạng thái cũ, tạo lịch hẹn xong mới chuyển.
      const ps = potentialStatus ? v.potential_status || null : undefined;
      const convert = ps === CONVERTED_STATUS;
      const input: CustomerInput = {
        ...(locked
          ? { full_name: editing.full_name, phone: editing.phone, social_name: editing.social_name, stage: editing.stage }
          : { full_name: v.full_name.trim(), phone: formatPhone(v.phone), social_name: v.social_name || null, stage: v.stage }),
        ...(editSource && v.source !== oldSource ? { source: v.source } : {}),
        rating: v.rating || null,
        staff_id: v.staff_id || null,
        // Sales đã ẩn khỏi form → giữ nguyên giá trị đang có. Master lấy từ tour.
        sales_id: editing?.sales_id ?? null,
        first_contact: v.first_contact || null,
        // Trang Quản lý khách hàng ẩn ô ảnh cọc → giữ nguyên ảnh đang có.
        payment_confirm_url: potentialStatus ? editing?.payment_confirm_url ?? null : v.payment_confirm_url || null,
        // Chỉ gửi khi đổi (và khi ô này có hiện) → không ghi đè tiền cọc người khác vừa nhập.
        ...(!potentialStatus && (v.deposit_amount ?? null) !== (editing?.deposit_amount ?? null) ? { deposit_amount: v.deposit_amount ?? null } : {}),
        region_code: v.region_code || null,
        address_detail: v.address_detail || null,
        follow_up_at: v.follow_up_at ?? null,
        service_categories: v.service_categories ?? [],
        ...(ps !== undefined && !convert ? { potential_status: ps } : {}),
        referrer_id: v.referrer_id ?? null,
      };
      const res = editing
        ? await updateCustomer(editing.id, input)
        : await createCustomer(input);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(editing ? t("updateOk") : t("createOk"));
      onClose();
      if (convert && editing) potentialStatus?.onConvert(editing.id);
    });

  const required = [{ required: true, whitespace: true, message: t("required") }];

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      pending={pending || uploading}
      title={
        locked ? (
          <div className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 truncate">
              {[editing.full_name, editing.phone, editing.social_name !== editing.full_name && editing.social_name]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <StatusTag color={stageOpt?.color} label={stageOpt ? optionLabel(stageOpt, locale) : editing.stage} className="font-normal" />
          </div>
        ) : undefined
      }
      submitText={editing ? t("save") : t("createSubmit")}
      onSubmit={() => form.submit()}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={onFinish}
        // Chọn stage Liên hệ lại → điền sẵn giờ hiện tại vào Lịch nhắc nếu còn trống.
        onValuesChange={(changed: Partial<Values>) => {
          if (changed.stage && isFollowUpStage(changed.stage) && !form.getFieldValue("follow_up_at")) {
            form.setFieldValue("follow_up_at", nowMinute());
          }
        }}
        initialValues={{
          full_name: editing?.full_name ?? "",
          phone: editing?.phone ?? "",
          social_name: editing?.social_name ?? "",
          source: oldSource,
          stage: editing?.stage ?? "", // khách mới: bắt buộc chọn, không mặc định
          rating: editing?.rating ?? "",
          staff_id: editing?.staff_id ?? "",
          first_contact: editing ? editing.first_contact?.slice(0, 10) ?? "" : dayjs().format("YYYY-MM-DD"), // khách mới: hôm nay
          deposit_amount: editing?.deposit_amount ?? null,
          payment_confirm_url: editing?.payment_confirm_url ?? null,
          region_code: editing?.region_code ?? "",
          address_detail: editing?.address_detail ?? "",
          follow_up_at: editing?.follow_up_at ?? null,
          service_categories: editing?.service_categories ?? [],
          potential_status: editing?.potential_status ?? "",
          referrer_id: editing?.referrer_id ?? null,
        }}
      >
        {locked ? (
          // Giữ field stage (ẩn) để `useWatch("stage")` còn chạy cho Liên hệ lại / nhóm dịch vụ.
          <Form.Item name="stage" hidden>
            <Input />
          </Form.Item>
        ) : (<>
        <Form.Item name="full_name" label={t("colName")} rules={required}>
          <Input />
        </Form.Item>
        <Form.Item
          name="phone"
          label={t("colPhone")}
          rules={[
            // Sửa khách Instagram: được để trống (khách chưa cho SĐT). Tạo tay vẫn bắt buộc.
            ...(editing && phoneOptional(editSource ? source : editing.source) ? [] : required),
            { validator: (_, v?: string) => (!v || isValidPhone(v) ? Promise.resolve() : Promise.reject(new Error(t("phoneInvalid")))) },
          ]}
          normalize={normalizePhone}
        >
          <Input inputMode="tel" autoComplete="off" />
        </Form.Item>
        <Form.Item name="social_name" label={t("socialName")}>
          <Input />
        </Form.Item>
        {editSource && <SourceField />}
        <Form.Item name="stage" label={t("colStage")} rules={required} extra={t("stageAutoHint")}>
          <ClearableSelect
            clearable={false}
            placeholder={t("chooseStage")}
            options={selectOptions("stage", editing?.stage).filter(
              (o) => MANUAL_STAGES.includes(o.value) || o.value === editing?.stage,
            )}
            ariaLabel={t("colStage")}
          />
        </Form.Item>
        </>)}
        {potentialStatus && (
          <Form.Item name="potential_status" label={potentialStatus.label}>
            <ClearableSelect options={potentialStatus.options} placeholder={t("noneOption")} ariaLabel={potentialStatus.label} />
          </Form.Item>
        )}
        {isFollowUpStage(stage) && (
          <Form.Item name="follow_up_at" label={t("followUpAt")} trigger="onSave"
            rules={[{ required: true, message: t("followUpRequired") }]}>
            <AppointmentDate className="w-full" onSave={() => {}} />
          </Form.Item>
        )}
        <Form.Item name="service_categories" label={t("serviceCategories")} dependencies={["stage"]}
          rules={[{ required: needsServiceGroup(stage), type: "array", min: 1, message: t("serviceGroupRequired") }]}>
          <Select mode="multiple" allowClear placeholder={t("chooseServiceGroup")} options={groups.options} />
        </Form.Item>
        {/* Đánh giá đang ẩn khỏi UI — giữ field ẩn để lưu form không xoá giá trị cũ. */}
        <Form.Item name="rating" hidden>
          <Input />
        </Form.Item>
        <Form.Item name="staff_id" label={t("colStaff")}>
          <ClearableSelect
            options={staffOptions(staff, editing?.staff_id)}
            placeholder={t("noneOption")}
            ariaLabel={t("colStaff")}
          />
        </Form.Item>
        {/* Hoa hồng giới thiệu 5% tiền thực thu mọi thẻ của khách. Khách đã có thẻ → chỉ admin đổi / gỡ (trigger DB). */}
        <Form.Item name="referrer_id" label={tr("referrer")}>
          <ReferrerSelect />
        </Form.Item>
        <Form.Item name="first_contact" label={t("colFirstContact")}>
          <DatePicker placeholder={t("pickDate")} />
        </Form.Item>
        <Form.Item name="region_code" label={t("region")}>
          <RegionSelect provinceLabel={t("province")} cityLabel={t("city")} />
        </Form.Item>
        <Form.Item name="address_detail" label={t("addressDetail")} rules={[{ max: 500 }]}>
          {/* 1 dòng = cao bằng các ô khác; gõ dài tự giãn. */}
          <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} />
        </Form.Item>
        {/* Tiền cọc + ảnh chuyển khoản: khách tiềm năng chưa đặt lịch → chưa có cọc, ẩn ở trang Quản lý khách hàng. */}
        {!potentialStatus && (<>
          <Form.Item name="deposit_amount" label={t("colDeposit")}>
            <MoneyInput ariaLabel={t("colDeposit")} />
          </Form.Item>
          <Form.Item name="payment_confirm_url" label={t("paymentConfirm")} className="mb-0">
            <ImageUpload paste kind="deposit" onBusyChange={setUploading} label={t("uploadImage")} />
          </Form.Item>
        </>)}
      </Form>
      {/* Ghi chú Telesales: soạn + timeline ngay trong drawer (ngoài Form → lưu ghi chú độc lập với nút Lưu), chỉ thêm không xoá. */}
      {withNotes && editing && (
        <Section title={t("colNotes")} className="mt-6">
          <NotesPanel notes={editing.notes ?? []} staff={staff} autoFocus={false}
            onAdd={canEdit ? (input) => addCustomerNote(editing.id, input) : undefined} />
        </Section>
      )}
    </FormDrawer>
  );
}
