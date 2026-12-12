"use client";

import { useState, useTransition } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Divider, Form, Input, Modal, Select } from "antd";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { createReferrer, listReferrers } from "@/app/(app)/referrals/actions";
import { isValidPhone, normalizePhone, phoneQuery } from "@/lib/phone";
import { toast } from "@/lib/toast";
import type { Referrer } from "@/types/referral";

const KEY = ["referrers"];

/**
 * Ô chọn người giới thiệu (value/onChange chuẩn antd — dùng thẳng trong Form.Item): tìm theo tên hoặc SĐT,
 * dòng cuối "+ Thêm người giới thiệu" mở modal Tên + SĐT, tạo xong tự chọn. Danh sách tự nạp (React Query).
 */
export function ReferrerSelect({ value, onChange }: { value?: string | null; onChange?: (v: string | null) => void }) {
  const t = useTranslations("referrals");
  const qc = useQueryClient();
  const list = useQuery({ queryKey: KEY, queryFn: () => listReferrers() });
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [pending, start] = useTransition();
  const [form] = Form.useForm<{ full_name: string; phone: string }>();

  const openAdd = () => {
    // Gõ tìm không ra → điền sẵn chữ đã gõ vào ô SĐT (toàn số) hoặc ô Tên.
    const s = search.trim();
    const phone = phoneQuery(s);
    form.setFieldsValue(phone ? { full_name: "", phone } : { full_name: s, phone: "" });
    setAdding(true);
  };

  const save = (v: { full_name: string; phone: string }) =>
    start(async () => {
      const res = await createReferrer(v);
      if (!res.referrer) {
        toast.error(res.error ?? t("saveFailed"));
        return;
      }
      const r = res.referrer;
      qc.setQueryData<Referrer[]>(KEY, (old = []) => (old.some((x) => x.id === r.id) ? old : [...old, r]));
      onChange?.(r.id);
      setAdding(false);
    });

  return (
    <>
      <Select
        value={value || undefined}
        onChange={(v) => onChange?.(v ?? null)}
        allowClear
        loading={list.isLoading}
        placeholder={t("choose")}
        aria-label={t("referrer")}
        showSearch={{ optionFilterProp: "label", onSearch: setSearch }}
        options={(list.data ?? []).map((r) => ({ value: r.id, label: `${r.full_name} · ${r.phone}` }))}
        notFoundContent={list.isError ? t("loadFailed") : t("notFound")}
        popupRender={(menu) => (
          <>
            {menu}
            <Divider className="my-1" />
            <Button type="text" block icon={<Plus className="size-4" />} className="justify-start" onClick={openAdd}>
              {t("add")}
            </Button>
          </>
        )}
      />
      <Modal open={adding} title={t("add")} okText={t("add")} confirmLoading={pending} destroyOnHidden
        onOk={() => form.submit()} onCancel={() => setAdding(false)}>
        <Form form={form} layout="vertical" requiredMark={false} onFinish={save}>
          <Form.Item name="full_name" label={t("name")} rules={[{ required: true, whitespace: true, message: t("nameRequired") }, { max: 200 }]}>
            <Input autoFocus />
          </Form.Item>
          <Form.Item name="phone" label={t("phone")} normalize={normalizePhone} className="mb-0"
            rules={[{ required: true, message: t("phoneRequired") },
              { validator: (_, v?: string) => (!v || isValidPhone(v) ? Promise.resolve() : Promise.reject(new Error(t("phoneInvalid")))) }]}>
            <Input inputMode="tel" autoComplete="off" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
