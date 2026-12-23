"use client";

import { Form, Radio } from "antd";
import { useTranslations } from "next-intl";

import { SourceIcon } from "@/components/common/source-icon";
import { CUSTOMER_OPTIONS, MANUAL_SOURCES, OTHER_SOURCE } from "@/lib/customer-options";

/** Ô Nguồn (field `source`) khi tạo / sửa khách chưa có hội thoại SMAX — bắt buộc, không chọn sẵn. */
export function SourceField() {
  const t = useTranslations("customers");
  return (
    <Form.Item name="source" label={t("colSource")} rules={[{ required: true, message: t("chooseSource") }]}>
      <Radio.Group
        optionType="button"
        options={MANUAL_SOURCES.map((value) => ({
          value,
          label: value === OTHER_SOURCE ? t("sourceOther") : (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="inline-flex"><SourceIcon source={value} className="size-4" /></span>
              {CUSTOMER_OPTIONS.find((o) => o.kind === "source" && o.value === value)?.label_vi}
            </span>
          ),
        }))}
      />
    </Form.Item>
  );
}
