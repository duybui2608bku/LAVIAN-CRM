"use client";

import { ConfigProvider, Drawer, type DrawerProps, type ThemeConfig } from "antd";

import { useIsTouch } from "@/hooks/use-is-mobile";

/**
 * Drawer gọn (máy có chuột): nhãn field 12 · control 32 · lề 20 (chữ 13/15 như toàn app).
 * Cảm ứng giữ cỡ chuẩn (control 40) cho dễ chạm.
 */
const COMPACT: ThemeConfig = {
  token: { controlHeight: 32 },
  components: {
    Form: { itemMarginBottom: 14, verticalLabelPadding: "0 0 4px", labelFontSize: 12 },
    Drawer: { paddingLG: 20, footerPaddingBlock: 10, footerPaddingInline: 20 },
  },
};

/** Thay thế trực tiếp cho antd `Drawer` — mọi drawer trong app dùng cái này. */
export function AppDrawer(props: DrawerProps) {
  const touch = useIsTouch();
  return <ConfigProvider theme={touch ? undefined : COMPACT}>
    <Drawer {...props} />
  </ConfigProvider>;
}
