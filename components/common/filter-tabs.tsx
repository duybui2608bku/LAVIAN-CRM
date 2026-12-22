"use client";

import { Segmented } from "antd";

import { useIsMobile } from "@/hooks/use-is-mobile";

/**
 * Hàng lọc nhanh của danh sách (trạng thái, Hôm nay / Ngày mai…) — 1 kiểu cho mọi trang, đặt ngay trên PageToolbar.
 * Đổi trang / màn con thì dùng Tabs gạch chân, không dùng cái này. Nhiều mục trên điện thoại thì cuộn ngang.
 */
export function FilterTabs<T extends string>({ value, onChange, items, ariaLabel }: {
  /** Giá trị không có trong `items` = không mục nào sáng (vd. khoảng ngày tự chọn). */
  value: T | null;
  onChange: (value: T) => void;
  items: { value: T; label: string; count?: number; title?: string }[];
  ariaLabel?: string;
}) {
  const mobile = useIsMobile();
  return <div className="max-w-full shrink-0 overflow-x-auto">
    <Segmented<string> value={value ?? "__none"} onChange={(v) => onChange(v as T)} aria-label={ariaLabel} block={mobile && items.length <= 3}
      options={items.map((i) => ({
        value: i.value,
        title: i.title ?? i.label,
        label: <>{i.label}{i.count != null && <span className="ms-1.5 tabular-nums text-muted-foreground">{i.count}</span>}</>,
      }))} />
  </div>;
}
