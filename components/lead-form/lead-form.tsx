"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Button, ConfigProvider, Form, Input, InputNumber, Result, Select, Spin, Tooltip, type ThemeConfig } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { Bug, CircleAlert, LogOut } from "lucide-react";

import {
  checkLeadCustomer,
  leadSession,
  submitLead,
  generateLeadVoucher,
  type LeadCustomer,
  type LeadInput,
  type LeadMode,
} from "@/app/lead-form/actions";
import { AppointmentDate, nowMinute } from "@/components/appointments/appointment-date";
import { ClearableSelect } from "@/components/common/clearable-select";
import { ImageUpload } from "@/components/common/image-upload";
import { RegionSelect } from "@/components/common/region-select";
import { UserAvatar } from "@/components/common/user-avatar";
import { IDR_CURRENCY, sanitizeCurrencyInput } from "@/lib/currency";
import { optionLabel } from "@/lib/customers";
import { BOOKED_STAGE, DEPOSITED_STAGE, isFollowUpStage, leadSource, needsAppointment, needsDeposit, needsServiceGroup, phoneOptional, raiseStage, SYSTEM_STAGES } from "@/lib/customer-options";
import { formatPhone, isValidPhone, normalizePhone, smaxPhone } from "@/lib/phone";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { EnumOption } from "@/types/customer";
import { useServiceGroups } from "@/components/common/service-groups";
import { VoucherButton } from "@/components/lead-form/voucher-card";
import type { LeadVoucher } from "@/lib/cards";
import { LanguageSelect } from "@/components/lead-form/language-select";
import { LeadLogin } from "@/components/lead-form/lead-login";
import type { LeadUser } from "@/lib/lead-auth";
import { leadAuthClient, leadToken } from "@/lib/supabase/lead-client";

const requestCustomer = (integrationId: string) =>
  window.parent.postMessage(
    { name: "__SM_FORM_CUSTOMER", data: { integration_id: integrationId } },
    "*",
  );

type SmaxMeta = Pick<
  LeadInput,
  "social_name" | "picture" | "tags" | "thread" | "smax_data"
>;

const EMPTY_META: SmaxMeta = {
  social_name: "",
  picture: "",
  tags: [],
  thread: null,
  smax_data: null,
};

type Values = {
  full_name: string;
  phone: string;
  stage: string;
  deposit_amount: number | null;
  payment_confirm_url: string | null;
  region_code: string;
  address_detail: string;
  note: string;
  // Lịch nhắc follow-up — chỉ stage Tiềm năng / Cân nhắc (không phải lịch hẹn).
  follow_up_at: string | null;
  // Lịch hẹn tới chi nhánh kèm theo — các stage còn lại (bắt buộc khi vừa chọn Booking).
  scheduled_at: string;
  service_categories: string[];
  website: string; // honeypot chống bot — người thật không thấy ô này
};

// Trường lấy theo khách đang có trong CRM — fill khi tìm thấy, reset khi đổi khách.
const CRM_FIELDS = ["stage", "deposit_amount", "payment_confirm_url", "region_code", "address_detail", "follow_up_at", "service_categories"] as const;

const DEFAULTS: Values = {
  full_name: "",
  phone: "",
  region_code: "",
  address_detail: "",
  stage: "", // bắt buộc chọn — không còn mặc định
  deposit_amount: null,
  payment_confirm_url: null,
  note: "",
  follow_up_at: null,
  scheduled_at: "",
  service_categories: [],
  website: "",
};

const formatIdr = (v: number | string | undefined) =>
  v === undefined || v === "" ? "" : Number(v).toLocaleString("id-ID");
const parseIdr = (v: string | undefined) =>
  sanitizeCurrencyInput(v ?? "") as unknown as number;

type LeadFormProps = {
  stages: EnumOption[];
};

// Form nhúng trong khung SMAX hẹp → control/nhãn/khoảng cách gọn hơn phần còn lại của app.
const COMPACT: ThemeConfig = {
  token: { controlHeight: 36 },
  components: {
    Form: { itemMarginBottom: 12, verticalLabelPadding: "0 0 4px", labelFontSize: 13 },
  },
};

export function LeadForm(props: LeadFormProps) {
  return (
    <ConfigProvider theme={COMPACT}>
      <LeadAuthGate {...props} />
    </ConfigProvider>
  );
}

/**
 * Bắt buộc đăng nhập (Telesales / Leader / admin). Phiên ở localStorage (iframe SMAX không có cookie CRM);
 * server kiểm tra lại token ở mọi action. undefined = đang kiểm tra, null = chưa đăng nhập.
 */
function LeadAuthGate(props: LeadFormProps) {
  const [session, setSession] = useState<{ user: LeadUser; uploadToken: string } | null>();
  const signOut = useCallback(async () => {
    await leadAuthClient().auth.signOut({ scope: "local" });
    setSession(null);
  }, []);
  const verify = useCallback(async (token: string) => {
    if (!token) return setSession(null);
    const res = await leadSession(token);
    if (res.user && res.uploadToken) return setSession({ user: res.user, uploadToken: res.uploadToken });
    toast.error(res.error ?? "");
    await signOut();
  }, [signOut]);
  const check = useCallback(() => leadToken().then(verify), [verify]);
  useEffect(() => {
    void check();
  }, [check]);

  if (session === undefined) return <div className="flex flex-1 items-center justify-center"><Spin /></div>;
  if (!session) return <LeadLogin onSignedIn={check} />;
  return <LeadFormInner {...props} user={session.user} uploadToken={session.uploadToken} onSignOut={signOut} />;
}

function LeadFormInner({ stages, user, uploadToken, onSignOut }: LeadFormProps & {
  user: LeadUser;
  /** Token upload ảnh bill — server cấp sau khi xác thực phiên, hạn 24h. */
  uploadToken: string;
  onSignOut: () => void;
}) {
  const groups = useServiceGroups();
  const t = useTranslations("leadForm");
  const ta = useTranslations("appointments");
  const locale = useLocale();
  const params = useSearchParams();
  const integrationId = params.get("integration_id") ?? "";
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false); // ảnh chuyển khoản đang tải → chưa cho gửi
  const [done, setDone] = useState(false);
  // Màn hình thành công: khách vừa lưu (để bấm Generate voucher) + voucher đã có của khách.
  const [saved, setSaved] = useState<{ id: string; phone: string; voucher: LeadVoucher | null } | null>(null);
  const [eventLog, setEventLog] = useState("");
  const [showLog, setShowLog] = useState(false);
  const [customerId, setCustomerId] = useState("");
  // Khách đã có trong CRM (giai đoạn + CSKH hiện tại) hoặc null.
  const [existing, setExisting] = useState<LeadCustomer | null>(null);
  const [checkingCustomer, setCheckingCustomer] = useState(false);
  const [embedded] = useState(
    () => typeof window !== "undefined" && window.parent !== window,
  );

  const [form] = Form.useForm<Values>();
  const stage = Form.useWatch("stage", form);
  // Tiềm năng / Cân nhắc → ô Lịch nhắc (bắt buộc); stage khác → ô Lịch hẹn + dịch vụ (bắt buộc khi vừa chọn Booking).
  const followUp = isFollowUpStage(stage);
  const needAppointment = needsAppointment(stage, existing?.stage);
  const needServiceGroup = needsServiceGroup(stage);

  const smaxIdRef = useRef<string | null>(null);
  const [smaxMeta, setSmaxMeta] = useState<SmaxMeta>(EMPTY_META);
  // Hội thoại Instagram: khách có thể chưa cho SĐT mà vẫn quan tâm → không bắt buộc.
  const phoneRequired = !phoneOptional(leadSource(smaxMeta.thread?.link));

  useEffect(() => {
    if (!embedded) return;

    // touched: false — setFieldValue / setFieldsValue đánh dấu ô "đã chạm", SĐT ở CRM về sau sẽ không điền được.
    const fillPhone = (value: string) => form.setFields([{ name: "phone", value, touched: false, errors: [] }]);

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return; // chỉ nhận tin từ trang đang nhúng form
      const msg = event.data;
      if (typeof msg !== "object" || !msg?.name) return;

      setEventLog(JSON.stringify(msg, null, 2));
      if (msg.name !== "__SM_FORM_CUSTOMER") return;

      const c = msg.data?.customer ?? {};
      const meta: SmaxMeta = {
        social_name: c.name_original ? String(c.name_original) : "",
        picture: c.picture ? String(c.picture) : "",
        tags: Array.isArray(c.tags) ? c.tags : [],
        thread: msg.data?.thread ?? null,
        smax_data: msg.data && typeof msg.data === "object" ? msg.data : null,
      };

      setSmaxMeta((prev) =>
        JSON.stringify(prev) === JSON.stringify(meta) ? prev : meta,
      );

      const id = c.id ? String(c.id) : "";
      const phone = smaxPhone(c);
      const prev = smaxIdRef.current;
      smaxIdRef.current = id;
      setCustomerId(id);

      if (id === prev) {
        // Poll cùng một khách: không query DB lại và không đụng dữ liệu đang nhập.
      } else if (!id) {
        setExisting(null);
      } else {
        setCheckingCustomer(true);
        // Kèm SĐT: khách đổi kênh (IG → WA) có SMAX id mới vẫn nhận ra khách cũ.
        void leadToken()
          .then((token) => checkLeadCustomer(token, id, phone))
          .then((found) => {
            if (smaxIdRef.current !== id) return;
            setExisting(found);
            // Fill giá trị hiện tại trong CRM — bỏ qua ô người dùng đã tự chọn.
            if (found) {
              for (const f of CRM_FIELDS) {
                if (!form.isFieldTouched(f)) form.setFieldValue(f, found[f]);
              }
              if (found.phone && !form.isFieldTouched("phone")) form.setFieldValue("phone", found.phone);
            }
          })
          .catch(() => {
            if (smaxIdRef.current !== id) return;
            setExisting(null);
            toast.error(t("checkFailed")); // không để Telesales tưởng đây là khách mới
          })
          .finally(() => {
            if (smaxIdRef.current === id) setCheckingCustomer(false);
          });
      }

      if (prev === null) {
        if (c.name && !form.getFieldValue("full_name")) {
          form.setFieldValue("full_name", String(c.name));
        }
        if (phone && !form.getFieldValue("phone")) {
          fillPhone(phone);
        }
      } else if (id !== prev) {
        // Đổi sang khách khác: reset luôn giai đoạn/CSKH/lịch hẹn đang nhập của khách trước.
        form.resetFields([...CRM_FIELDS, "scheduled_at"]);
        form.setFieldsValue({ full_name: c.name ? String(c.name) : "" });
        fillPhone(phone);
      }
    };

    window.addEventListener("message", onMessage);
    requestCustomer(integrationId);
    const timer = setInterval(() => requestCustomer(integrationId), 3000);

    return () => {
      clearInterval(timer);
      window.removeEventListener("message", onMessage);
    };
  }, [embedded, form, integrationId, t]);

  // Sinh voucher cho khách (SMAX id / SĐT) → cập nhật state hiển thị; lỗi thì toast, trả null.
  const newVoucher = async (smaxId: string, phone: string, onDone: (v: LeadVoucher) => void) => {
    const res = await generateLeadVoucher(await leadToken(), smaxId, phone ? formatPhone(phone) : "");
    if (!res.voucher) {
      toast.error(res.error ?? "");
      return null;
    }
    onDone(res.voucher);
    return res.voucher;
  };

  const onSubmit = (mode: LeadMode) => () =>
    void form.validateFields().then((raw) => start(async () => {
      const { scheduled_at, follow_up_at, ...values } = { ...raw, full_name: raw.full_name.trim(), phone: formatPhone(raw.phone) };
      const followUpStage = isFollowUpStage(values.stage);
      const res = await submitLead(
        await leadToken(),
        {
          ...values,
          // Không sửa → null (server giữ nguyên), không ghi đè số người khác vừa nhập.
          deposit_amount: values.deposit_amount === (existing?.deposit_amount ?? null) ? null : values.deposit_amount,
          // Tiềm năng / Cân nhắc → lịch nhắc; còn lại có chọn ngày giờ → server tạo lịch hẹn kèm.
          follow_up_at: followUpStage ? follow_up_at : null,
          appointment: !followUpStage && scheduled_at ? { scheduled_at } : null,
          customer_id: customerId,
          ...smaxMeta,
        },
        mode,
      );
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      setSaved({ id: customerId, phone: values.phone, voucher: existing?.voucher ?? null });
      setDone(true);
    }), () => {}); // thiếu dữ liệu: antd đã hiện lỗi dưới từng ô

  // Telesales của khách: cập nhật khách đã có người phụ trách → giữ người cũ (server), còn lại = tài khoản đang đăng nhập.
  const owner = existing?.staff_id
    ? { id: existing.staff_id, user_name: existing.staff_name, avatar_url: existing.staff_avatar }
    : user;

  if (done) {
    return (
      <Result
        status="success"
        title={t("successTitle")}
        subTitle={t("successBody")}
        extra={
          <div className="flex flex-col items-center gap-4">
            {/* Đã có mã → mở lại (quá ngày phát = tiền xe 300k); chưa có → Telesales bấm tạo (server kiểm tra). */}
            {saved && (
              <VoucherButton voucher={saved.voucher}
                generate={() => newVoucher(saved.id, saved.phone, (v) => setSaved({ ...saved, voucher: v }))} />
            )}
            <Button
              type="primary"
              onClick={() => {
                form.resetFields();
                setDone(false);
                setSaved(null);
                smaxIdRef.current = null;
                if (embedded) requestCustomer(integrationId);
              }}
            >
              {t("again")}
            </Button>
          </div>
        }
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <FitToHeight>
      <Form
        form={form}
        layout="vertical"
        // Ô bắt buộc (theo rules.required, kể cả điều kiện như ngày hẹn) → dấu sao đỏ sau nhãn.
        requiredMark={(label, { required }) => (
          <>
            {label}
            {required && <span aria-hidden className="ms-1 text-destructive">*</span>}
          </>
        )}
        initialValues={DEFAULTS}
        // Chỉ chạy khi người dùng tự chọn (setFieldValue không kích hoạt).
        onValuesChange={(changed: Partial<Values>) => {
          // Chọn stage → ô ngày giờ bắt buộc vừa hiện (Lịch nhắc / Lịch hẹn) điền sẵn giờ hiện tại nếu còn trống.
          // Lịch hẹn không bắt buộc thì để trống — có giá trị là server tạo lịch hẹn kèm.
          if (changed.stage) {
            const field = isFollowUpStage(changed.stage) ? "follow_up_at"
              : needsAppointment(changed.stage, existing?.stage) ? "scheduled_at" : null;
            if (field && !form.getFieldValue(field)) form.setFieldValue(field, nowMinute());
          }
          // Chọn ngày hẹn → Đã đặt lịch; nhập tiền cọc → Đã đặt cọc (chỉ nâng, không hạ).
          const to = changed.deposit_amount ? DEPOSITED_STAGE : changed.scheduled_at ? BOOKED_STAGE : null;
          if (to) {
            form.setFieldValue("stage", raiseStage(form.getFieldValue("stage") ?? "", to));
            void form.validateFields(["stage"]).catch(() => {}); // gỡ lỗi "chọn trạng thái" nếu đang hiện
          }
        }}
      >
        <div className="grid grid-cols-2 gap-x-3">
          <Form.Item
            name="full_name"
            label={
              <span className="inline-flex items-center gap-1">
                {t("name")}
                {/* Khách đã có trong CRM: chỉ icon, hover/chạm mới hiện đủ câu. */}
                {existing && (
                  <Tooltip title={t("existingCustomer")} trigger={["hover", "click"]}>
                    <CircleAlert className="size-4 cursor-help text-warning" aria-label={t("existingCustomer")} />
                  </Tooltip>
                )}
              </span>
            }
            rules={[{ required: true, whitespace: true, max: 120, message: t("nameRequired") }]}
          >
            <Input autoFocus />
          </Form.Item>
          <Form.Item
            name="phone"
            label={t("phone")}
            rules={[
              { required: phoneRequired, message: t("phoneInvalid") },
              { validator: (_, v?: string) => (!v || isValidPhone(v) ? Promise.resolve() : Promise.reject(new Error(t("phoneInvalid")))) },
            ]}
            normalize={normalizePhone}
          >
            <Input type="text" inputMode="tel" autoComplete="tel" placeholder={phoneRequired ? undefined : t("phoneOptionalIg")} />
          </Form.Item>
        </div>
        {/* Tạm ẩn "Địa chỉ chi tiết" (2026-11-16) — bỏ comment để hiện lại. Không gửi field → server giữ giá trị cũ.
        <Form.Item name="address_detail" label={t("addressDetail")} rules={[{ max: 500 }]}>
          <Input placeholder={t("noteOptional")} />
        </Form.Item>
        */}
        {/* Tỉnh | Huyện/TP: 2 ô nhãn riêng, cùng 1 giá trị region_code. */}
        <Form.Item name="region_code" noStyle>
          <RegionSelect
            provinceLabel={t("province")}
            cityLabel={t("city")}
            className="grid grid-cols-2 gap-x-3"
            field={(label, control) => <Form.Item label={label}>{control}</Form.Item>}
          />
        </Form.Item>
        {/* Thứ tự hàng: Telesales | Status → Ngày hẹn | Nhóm dịch vụ → Tiền cọc | Ảnh xác nhận thanh toán. */}
        <div className="grid grid-cols-2 gap-x-3">
          {/* Không còn ô chọn: Telesales = tài khoản đăng nhập (khách cũ giữ người phụ trách). */}
          <Form.Item label={t("staff")}>
            <div className="flex h-9 items-center gap-2 truncate rounded-md border border-border bg-muted/40 px-2.5 text-sm">
              <UserAvatar src={owner.avatar_url} size={20} />
              <span className="truncate">{owner.user_name}</span>
            </div>
          </Form.Item>
          <Form.Item name="stage" label={t("stage")} rules={[{ required: true, message: t("stageRequired") }]}>
            <ClearableSelect
              className="w-full"
              clearable={false}
              placeholder={t("stageRequired")}
              // Đã đến / Đã mua do hệ thống đặt — chỉ hiện khi khách đang ở đó. Chữ thường, không tag màu.
              options={stages
                .filter((o) => !SYSTEM_STAGES.includes(o.value) || o.value === existing?.stage)
                .map((o) => ({ value: o.value, label: optionLabel(o, locale) }))}
              ariaLabel={t("stage")}
            />
          </Form.Item>
          {followUp ? (
            // Lịch nhắc follow-up (Telesales liên hệ lại) — không phải lịch hẹn tới chi nhánh.
            <Form.Item name="follow_up_at" label={t("followUpAt")} trigger="onSave"
              rules={[{ required: true, message: t("followUpRequired") }]}>
              <AppointmentDate className="w-full" onSave={() => {}} />
            </Form.Item>
          ) : (
            // dependencies: đổi stage → kiểm tra lại (bỏ lỗi "chọn ngày" khi stage không còn bắt buộc).
            <Form.Item name="scheduled_at" label={ta("date")} trigger="onSave" dependencies={["stage"]}
              rules={[{ required: needAppointment, message: ta("chooseDate") }]}>
              <AppointmentDate className="w-full" onSave={() => {}} />
            </Form.Item>
          )}
          {/* Lưu trên khách + lịch hẹn kèm; bắt buộc ở Tiềm năng / Cân nhắc / Đã đặt lịch / Đã mua. */}
          <Form.Item name="service_categories" label={ta("serviceCategories")} dependencies={["stage"]}
            rules={[{ required: needServiceGroup, type: "array", min: 1, message: t("serviceGroupRequired") }]}>
            <Select mode="multiple" allowClear placeholder={ta("choose")} options={groups.options} />
          </Form.Item>
          {/* Nhập tiền cọc → tự sang Đã đặt cọc; khách Đã đến / Đã mua thì khoá. */}
          <Form.Item name="deposit_amount" label={t("deposit")} dependencies={["stage"]}
            rules={needsDeposit(stage, existing?.stage) ? [{ required: true, type: "number", min: 1, message: t("depositRequired") }] : []}>
            <InputNumber<number>
              className="w-full"
              min={0}
              precision={0}
              controls={false}
              inputMode="numeric"
              placeholder="0"
              suffix={IDR_CURRENCY}
              formatter={formatIdr}
              parser={parseIdr}
              disabled={SYSTEM_STAGES.includes(stage)}
            />
          </Form.Item>
          <Form.Item name="payment_confirm_url" label={t("paymentConfirm")}>
            <ImageUpload paste kind="deposit" onBusyChange={setUploading} uploadToken={uploadToken} previewSrc={existing?.payment_confirm_preview} label={t("uploadImage")} className="aspect-auto h-20 w-full" />
          </Form.Item>
        </div>
        <Form.Item
          name="note"
          label={t("note")}
          rules={[{ max: 1000, message: t("noteTooLong") }]}
        >
          <Input.TextArea rows={2} placeholder={t("noteOptional")} />
        </Form.Item>
        {embedded && showLog && (
          <Form.Item label={t("log")}>
            <Input.TextArea rows={4} readOnly value={eventLog} />
          </Form.Item>
        )}
        <Form.Item name="website" hidden>
          <Input tabIndex={-1} autoComplete="off" aria-hidden="true" />
        </Form.Item>

        <div className="flex gap-2 pb-[env(safe-area-inset-bottom)]">
          {embedded && (
            <Button
              aria-label={t("log")}
              icon={<Bug className="size-4" />}
              onClick={() => setShowLog((v) => !v)}
            />
          )}
          <LanguageSelect />
          <Tooltip title={t("signOut", { name: user.user_name })}>
            <Button aria-label={t("signOut", { name: user.user_name })} icon={<LogOut className="size-4" />} onClick={onSignOut} />
          </Tooltip>
          <Button
            type="primary"
            className="flex-1"
            loading={pending || uploading}
            disabled={checkingCustomer || !!existing}
            onClick={onSubmit("create")}
          >
            {t("submit")}
          </Button>
          {existing && (
            <Button
              type="primary"
              className="flex-1"
              loading={pending || uploading}
              disabled={checkingCustomer}
              onClick={onSubmit("update")}
            >
              {t("update")}
            </Button>
          )}
        </div>
        {/* Khách đã có trong CRM → bấm sinh voucher (hoặc mở lại mã đã có) gửi khách. */}
        {existing && (
          <VoucherButton voucher={existing.voucher} className="mt-3"
            generate={() => newVoucher(customerId, form.getFieldValue("phone") ?? "", (v) => setExisting({ ...existing, voucher: v }))} />
        )}
      </Form>
      </FitToHeight>
    </div>
  );
}

/**
 * Vừa chiều cao còn lại của màn hình, không cuộn dọc: nội dung cao hơn chỗ trống thì thu nhỏ
 * (scale, giữ nguyên bề ngang). Nhỏ hơn MIN_SCALE mới cho cuộn để chữ vẫn đọc được.
 */
const MIN_SCALE = 0.7;
function FitToHeight({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    // offsetHeight không tính transform → luôn là chiều cao thật của nội dung.
    const ro = new ResizeObserver(() => {
      const avail = o.clientHeight;
      const natural = i.offsetHeight;
      if (!avail || !natural) return; // chưa layout
      setScale(natural > avail ? Math.max(Math.floor((avail / natural) * 1000) / 1000, MIN_SCALE) : 1);
    });
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={outer}
      className={cn("min-h-0 flex-1", scale > MIN_SCALE ? "overflow-hidden" : "overflow-y-auto")}
    >
      <div
        ref={inner}
        style={scale < 1 ? { transform: `scale(${scale})`, transformOrigin: "top left", width: `${100 / scale}%` } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
