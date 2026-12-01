"use client";

import { ConfigProvider, Drawer, type DrawerProps, type ThemeConfig } from "antd";

import { useIsTouch } from "@/hooks/use-is-mobile";
import { cn } from "@/lib/utils";

/**
 * Drawer gọn (máy có chuột): nội dung 13 · tiêu đề 15 · nhãn field 12 · control 32 · lề 20.
 * Drawer chứa nhiều thông tin trong khung hẹp → chữ nhỏ hơn trang 1 bậc cho thoáng, vẫn ≥ 12.
 * Chữ Tailwind trong drawer (`text-sm`, `text-lg`) thu theo qua class `drawer-compact` (globals.css).
 * Cảm ứng giữ cỡ chuẩn (chữ 14, control 40) cho dễ đọc / dễ chạm.
 */
const COMPACT: ThemeConfig = {
  token: { fontSize: 13, fontSizeLG: 15, controlHeight: 32 },
  components: {
    Form: { itemMarginBottom: 14, verticalLabelPadding: "0 0 4px", labelFontSize: 12 },
    Drawer: { paddingLG: 20, footerPaddingBlock: 10, footerPaddingInline: 20 },
  },
};

/** Thay thế trực tiếp cho antd `Drawer` — mọi drawer trong app dùng cái này. */
export function AppDrawer({ rootClassName, ...props }: DrawerProps) {
  const touch = useIsTouch();
  return <ConfigProvider theme={touch ? undefined : COMPACT}>
    <Drawer rootClassName={cn(!touch && "drawer-compact", rootClassName)} {...props} />
  </ConfigProvider>;
}
