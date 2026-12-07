"use client";

import { DatePicker as AntDatePicker, TimePicker as AntTimePicker, Button, Drawer, Input } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { useIsMobile, useIsTouch } from "@/hooks/use-is-mobile";
import { DATE_PRESETS, presetRange } from "@/lib/date-presets";
import { cn } from "@/lib/utils";

// Giá trị luôn là chuỗi `YYYY-MM-DD` ("" = trống) để khớp cột date + lib/date.
const FORMAT = "YYYY-MM-DD";
const DISPLAY = "DD/MM/YYYY";

const toDay = (s?: string | null) => (s ? dayjs(s, FORMAT) : null);
const toStr = (d?: Dayjs | null) => (d ? d.format(FORMAT) : "");

/** Date picker đơn. value/onChange dạng chuỗi `YYYY-MM-DD` ("" = trống). */
export function DatePicker({
  value,
  onChange,
  placeholder,
  className,
  id,
  allowClear = true,
}: {
  value?: string | null;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  id?: string;
  allowClear?: boolean;
}) {
  // Cảm ứng: chọn bằng lịch, không bật bàn phím che mất lịch.
  const touch = useIsTouch();
  return (
    <AntDatePicker
      id={id}
      inputReadOnly={touch}
      value={toDay(value)}
      onChange={(d) => onChange?.(toStr(d))}
      placeholder={placeholder}
      format={DISPLAY}
      allowClear={allowClear}
      className={className ?? "w-full"}
    />
  );
}

/** Giờ `HH:mm` ("" = trống), bước 15 phút — vd. giờ tour. */
export function TimePicker({ value, onChange, placeholder, className, id }: {
  value?: string | null;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  id?: string;
}) {
  const touch = useIsTouch();
  return (
    <AntTimePicker
      id={id}
      inputReadOnly={touch}
      value={value ? dayjs(value.slice(0, 5), "HH:mm") : null}
      onChange={(d) => onChange?.(d ? d.format("HH:mm") : "")}
      format="HH:mm"
      minuteStep={15}
      needConfirm={false}
      showNow={false}
      placeholder={placeholder}
      className={className ?? "w-full"}
    />
  );
}

/** Date range picker (kèm mốc nhanh Hôm nay / Tuần này / Tháng trước… trong popup).
 *  from/to dạng chuỗi `YYYY-MM-DD`, onChange trả cả cặp. */
export function DateRangePicker({
  from,
  to,
  onChange,
  placeholder,
  className,
  allowClear = true,
}: {
  from?: string;
  to?: string;
  onChange: (range: { from: string; to: string }) => void;
  /** Một chuỗi cho cả 2 ô (giữ API cũ) hoặc cặp [từ, đến]. */
  placeholder?: string | [string, string];
  className?: string;
  allowClear?: boolean;
}) {
  const ph: [string, string] | undefined =
    typeof placeholder === "string" ? [placeholder, placeholder] : placeholder;
  const touch = useIsTouch();
  const mobile = useIsMobile();
  const t = useTranslations("common.datePreset");
  const today = dayjs().format(FORMAT);
  if (mobile) {
    return <MobileDateRange from={from ?? ""} to={to ?? ""} onChange={onChange} placeholder={ph?.[0]}
      className={className} allowClear={allowClear} today={today} />;
  }
  const presets = DATE_PRESETS.map((p) => {
    const r = presetRange(p, today);
    return { label: t(p), value: [toDay(r.from)!, toDay(r.to)!] as [Dayjs, Dayjs] };
  });
  return (
    <AntDatePicker.RangePicker
      inputReadOnly={touch}
      presets={presets}
      value={from ? [toDay(from), toDay(to)] : null}
      onChange={(r) => onChange({ from: toStr(r?.[0]), to: toStr(r?.[1]) })}
      placeholder={ph}
      format={DISPLAY}
      allowClear={allowClear}
      className={className}
    />
  );
}

/** "01/12 – 07/12/2026" (cùng năm bỏ năm ở đầu); 1 ngày → "07/12/2026". */
function rangeLabel(from: string, to: string) {
  const end = toDay(to || from)!.format(DISPLAY);
  if (!to || to === from) return end;
  return `${toDay(from)!.format(from.slice(0, 4) === to.slice(0, 4) ? "DD/MM" : DISPLAY)} – ${end}`;
}

/**
 * Điện thoại: popup RangePicker (2 tháng + mốc nhanh) rộng hơn màn hình → nút hiện khoảng ngày, bấm mở bottom sheet
 * gồm chip mốc nhanh (bấm là áp dụng) + 2 ô ngày native có nhãn + Xoá / Áp dụng. Lịch do hệ điều hành vẽ nên không tràn.
 */
function MobileDateRange({ from, to, onChange, placeholder, className, allowClear, today }: {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  placeholder?: string;
  className?: string;
  allowClear: boolean;
  today: string;
}) {
  const t = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ from, to });
  const show = () => { setDraft({ from, to }); setOpen(true); };
  const apply = (r: { from: string; to: string }) => { onChange(r); setOpen(false); };
  // Thiếu ngày đến → 1 ngày; chọn ngược → đổi chỗ.
  const submit = () => {
    const end = draft.to || draft.from;
    apply(end < draft.from ? { from: end, to: draft.from } : { from: draft.from, to: end });
  };

  return (
    <>
      <Button icon={<CalendarDays className="size-4" aria-hidden />} onClick={show} aria-haspopup="dialog"
        className={cn("w-full justify-start!", className)}>
        <span className={cn("truncate", !from && "text-muted-foreground")}>
          {from ? rangeLabel(from, to) : (placeholder ?? t("dateRange.pick"))}
        </span>
      </Button>
      <Drawer open={open} onClose={() => setOpen(false)} placement="bottom" size="auto" closable={false}
        title={t("dateRange.title")} classNames={{ section: "rounded-t-2xl" }}>
        <div className="flex flex-col gap-4 pb-[env(safe-area-inset-bottom)]">
          <div className="grid grid-cols-3 gap-2">
            {DATE_PRESETS.map((p) => {
              const r = presetRange(p, today);
              const active = r.from === from && r.to === to;
              return (
                <Button key={p} type={active ? "primary" : "default"} ghost={active} className="h-11!"
                  onClick={() => apply(r)}>
                  {t(`datePreset.${p}`)}
                </Button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(["from", "to"] as const).map((k) => (
              <label key={k} className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
                {t(`dateRange.${k}`)}
                <Input type="date" size="large" value={draft[k]}
                  min={k === "to" ? draft.from || undefined : undefined}
                  onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} />
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            {allowClear ? (
              <Button size="large" className="flex-1" onClick={() => apply({ from: "", to: "" })}>{t("dateRange.clear")}</Button>
            ) : null}
            <Button size="large" type="primary" className="flex-1" disabled={!draft.from} onClick={submit}>
              {t("dateRange.apply")}
            </Button>
          </div>
        </div>
      </Drawer>
    </>
  );
}
