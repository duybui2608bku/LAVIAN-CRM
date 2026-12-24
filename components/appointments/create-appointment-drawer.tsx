"use client";

import { useMemo, useState, useTransition } from "react";
import { App, Button, Form, Input, Select } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";

import { createAppointment } from "@/app/(app)/appointments/actions";
import { AppointmentDate, nowMinute } from "@/components/appointments/appointment-date";
import { FormDrawer } from "@/components/common/form-drawer";
import { NoteTitleChips } from "@/components/common/notes";
import { useServiceGroups } from "@/components/common/service-groups";
import { staffOptions } from "@/components/common/user-avatar";
import { SourceField } from "@/components/customers/source-field";
import { clearPickCustomers, usePickCustomers } from "@/components/customers/use-pick-customers";
import { ReferrerSelect } from "@/components/referrals/referrer-select";
import type { ManualSource } from "@/lib/customer-options";
import { isValidPhone, normalizePhone, phoneQuery } from "@/lib/phone";
import { toast } from "@/lib/toast";
import type { AppointmentCustomer, AppointmentPatch, AppointmentStaff } from "@/types/appointment";

type CreateValues = Required<Pick<AppointmentPatch, "scheduled_at">> & Omit<AppointmentPatch, "scheduled_at"> & {
  customer_id?: string;
  /** Tạo nhanh khách mới (stage Booking) — thay cho customer_id. */
  new_name?: string;
  new_phone?: string;
  source?: ManualSource;
  /** Người giới thiệu của khách tạo nhanh (chọn có sẵn hoặc "+ Thêm" ngay trong ô). */
  new_referrer?: string | null;
  /** Ghi chú lúc tạo (nhãn chọn nhanh + nội dung) → ghi chú đầu tiên trên timeline của lịch. */
  note_title?: string;
  note?: string;
};

/** Form Tạo lịch hẹn — dùng chung: Lịch hẹn, Đặt lịch, Khách hàng, Khách tiềm năng, CSKH thẻ. */
export function CreateAppointmentDrawer({ open, onClose, onCreated, initialCustomer, customers, staff }: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  initialCustomer: string;
  customers: AppointmentCustomer[];
  staff: AppointmentStaff[];
}) {
  const t = useTranslations("appointments");
  const tr = useTranslations("referrals");
  const tn = useTranslations("notes");
  const groups = useServiceGroups();
  const { modal } = App.useApp();
  const [form] = Form.useForm<CreateValues>();
  const [pending, start] = useTransition();
  const [quick, setQuick] = useState(false); // khách chưa có trong CRM → nhập tên + SĐT + nguồn
  const [search, setSearch] = useState("");
  const staffId = Form.useWatch("staff_id", form);
  // Trang chỉ gửi khách đang hiển thị → gộp thêm danh sách chọn đầy đủ (tải khi mở form).
  const picked = usePickCustomers(open);
  const choices = useMemo(() => {
    if (!picked.length) return customers;
    const seen = new Set(picked.map((c) => c.id)); // danh sách đủ đã xếp theo tên → giữ thứ tự đó
    return [...picked, ...customers.filter((c) => !seen.has(c.id))];
  }, [customers, picked]);
  const customerStaff = (id?: string) => choices.find((c) => c.id === id)?.staff_id ?? undefined;

  // Chuyển sang tạo nhanh: điền sẵn từ ô tìm (toàn số → SĐT, còn lại → tên).
  const startQuick = () => {
    const q = search.trim();
    const phone = phoneQuery(q);
    form.setFieldsValue(phone ? { new_phone: phone } : { new_name: q });
    setQuick(true);
  };
  const close = () => { setQuick(false); onClose(); };

  const onFinish = ({ customer_id, new_name, new_phone, source, new_referrer, ...values }: CreateValues) => {
    const customer = quick
      ? { full_name: new_name ?? "", phone: new_phone ?? "", source: source!, referrer_id: new_referrer || null }
      : customer_id ?? "";
    const save = async (allowSameDay: boolean) => {
      try {
        const result = await createAppointment(customer,
          { ...values, note: values.note ?? "", note_title: values.note_title ?? "" }, allowSameDay);
        if (result.sameDay) {
          // Khách đã có lịch trong ngày → hỏi lại, tránh tạo trùng thay vì mở lịch cũ ra sửa.
          modal.confirm({
            title: t("sameDayTitle"),
            content: t("sameDayContent", { times: result.sameDay.map((at) => dayjs(at).format("HH:mm")).join(", ") }),
            okText: t("sameDayOk"), centered: true,
            onOk: () => save(true), // Promise → nút OK tự quay loading
          });
        } else if (result.error) toast.error(result.error);
        else { clearPickCustomers(); toast.success(t("saved")); setQuick(false); onCreated(); }
      } catch { toast.error(t("saveError")); }
    };
    start(() => save(false));
  };

  const toggle = (label: string, onClick: () => void) =>
    <Button type="link" size="small" className="h-auto p-0" onClick={onClick}>{label}</Button>;

  return <FormDrawer open={open} onClose={close} submitText={t("create")}
    pending={pending} onSubmit={() => form.submit()}>
    <Form form={form} layout="vertical" requiredMark={false} disabled={pending} onFinish={onFinish}
      // Chọn khách → Telesales tự điền theo khách (vẫn đổi được).
      onValuesChange={(changed: Partial<CreateValues>) => {
        if ("customer_id" in changed) form.setFieldValue("staff_id", customerStaff(changed.customer_id));
      }}
      // Ngày giờ hẹn mặc định = bây giờ (drawer huỷ khi đóng → mỗi lần mở lấy giờ mới).
      initialValues={{ customer_id: initialCustomer || undefined, staff_id: customerStaff(initialCustomer), scheduled_at: nowMinute() }}>
      {quick ? <>
        <Form.Item name="new_name" label={t("name")} rules={[{ required: true, whitespace: true, message: t("enterName") }, { max: 200 }]}>
          <Input autoFocus />
        </Form.Item>
        <Form.Item name="new_phone" label={t("phone")} normalize={normalizePhone} rules={[
          { required: true, message: t("enterPhone") },
          { validator: (_, v?: string) => !v || isValidPhone(v) ? Promise.resolve() : Promise.reject(new Error(t("phoneInvalid"))) },
        ]}>
          <Input inputMode="tel" autoComplete="off" />
        </Form.Item>
        <div className="-mt-3 mb-4">{toggle(t("pickExisting"), () => setQuick(false))}</div>
        <SourceField />
        {/* Người giới thiệu (1 hàng): chọn có sẵn hoặc "+ Thêm người giới thiệu" ngay trong ô. */}
        <Form.Item name="new_referrer" label={tr("referrer")}>
          <ReferrerSelect />
        </Form.Item>
      </> : <Form.Item name="customer_id" label={t("name")} rules={[{ required: true, message: t("chooseCustomer") }]}
        extra={toggle(t("quickCustomer"), startQuick)}>
        <Select showSearch={{ optionFilterProp: "label", onSearch: setSearch }} placeholder={t("chooseCustomer")}
          // Tìm không thấy → nút tạo nhanh ngay trong dropdown.
          notFoundContent={search.trim() ? toggle(t("quickCreate", { name: search.trim() }), startQuick) : undefined}
          options={choices.map((c) => ({ value: c.id, label: [c.full_name, c.phone].filter(Boolean).join(" · ") }))} />
      </Form.Item>}
      <Form.Item name="staff_id" label={t("staff")}>
        <Select allowClear showSearch={{ optionFilterProp: "title" }} placeholder={t("choose")}
          options={staffOptions(staff, staffId)} />
      </Form.Item>
      <Form.Item name="scheduled_at" label={t("date")} trigger="onSave" rules={[{ required: true, message: t("chooseDate") }]}>
        <AppointmentDate className="w-full" onSave={() => {}} />
      </Form.Item>
      {/* Telesales chỉ chọn nhóm; dịch vụ chi tiết điền sau trên bảng lịch hẹn / tour. */}
      <Form.Item name="service_categories" label={t("serviceCategories")}>
        <Select mode="multiple" allowClear placeholder={t("choose")} options={groups.options} />
      </Form.Item>
      {/* Ghi chú: cùng kiểu ô soạn ghi chú ở drawer lịch (chip nhãn → nội dung). */}
      <Form.Item label={t("note")} className="mb-0">
        <div className="flex flex-col gap-2">
          <Form.Item name="note_title" noStyle><NoteTitleChips /></Form.Item>
          <Form.Item name="note" noStyle>
            <Input.TextArea autoSize={{ minRows: 3, maxRows: 8 }} maxLength={10000} placeholder={tn("textPlaceholder")}
              aria-label={tn("textLabel")} />
          </Form.Item>
        </div>
      </Form.Item>
    </Form>
  </FormDrawer>;
}
