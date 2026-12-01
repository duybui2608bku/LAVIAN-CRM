"use client";

import { DatePicker } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";

import { useIsTouch } from "@/hooks/use-is-mobile";

/** Giờ hiện tại làm tròn phút (cùng dạng ISO picker trả về) — mặc định cho các form tạo. */
export const nowMinute = () => dayjs().second(0).millisecond(0).toISOString();

/** Confirm date and time together; changing the day alone never writes a booking. */
export function AppointmentDate({ value, disabled, className, format = "DD/MM/YYYY HH:mm", onSave }: {
  value?: string | null;
  /** Định dạng hiển thị (picker vẫn chọn cả ngày + giờ). */
  format?: string;
  disabled?: boolean;
  className?: string;
  onSave: (iso: string) => void;
}) {
  const t = useTranslations("appointments");
  const touch = useIsTouch();
  return <DatePicker
    inputReadOnly={touch}
    value={value ? dayjs(value) : null}
    showTime={{ format: "HH:mm" }}
    format={format}
    needConfirm
    allowClear={false}
    disabled={disabled}
    aria-label={t("date")}
    placeholder={t("chooseDate")}
    className={className ?? "w-48"}
    onChange={(date) => {
      const iso = date?.second(0).millisecond(0).toISOString();
      if (iso && iso !== value) onSave(iso);
    }}
  />;
}
