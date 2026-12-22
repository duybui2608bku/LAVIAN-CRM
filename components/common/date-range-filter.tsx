"use client";

import dayjs from "dayjs";

import { DateRangePicker } from "@/components/common/date-picker";
import { presetRange, type DatePreset, type DateRange } from "@/lib/date-presets";

/** Ngày hôm nay `YYYY-MM-DD` theo giờ máy người dùng (VN/WIB cùng UTC+7). */
export const todayYmd = () => dayjs().format("YYYY-MM-DD");

/** Khoảng ngày của 1 mốc tính từ hôm nay — dùng làm state ban đầu. */
export const initialRange = (preset: DatePreset): DateRange => presetRange(preset, todayYmd());

/** Bộ lọc ngày cho trang báo cáo: ô chọn khoảng ngày (mốc nhanh nằm trong popup lịch). */
export function DateRangeFilter({ value, onChange, className }: {
  value: DateRange;
  onChange: (range: DateRange) => void;
  className?: string;
}) {
  return (
    <DateRangePicker
      from={value.from}
      to={value.to}
      allowClear={false}
      className={className}
      onChange={(r) => r.from && onChange({ from: r.from, to: r.to || r.from })}
    />
  );
}
