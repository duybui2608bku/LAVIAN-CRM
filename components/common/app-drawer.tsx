"use client";

import { ConfigProvider, Drawer, type DrawerProps, type ThemeConfig } from "antd";

import { useIsTouch } from "@/hooks/use-is-mobile";

/**
 * Drawer gọn (máy có chuột): chữ nhỏ hơn trang 1 bậc — 11/12/14 (antd fontSize 12 + biến `--text-*` ở `.app-drawer`,
 * globals.css) · nhãn field 12 · control 32 · lề 20. Cảm ứng giữ cỡ chuẩn (control 40, chữ 14) cho dễ chạm.
 */
const COMPACT: ThemeConfig = {
  token: { controlHeight: 32, fontSize: 12 },
  components: {
    Form: { itemMarginBottom: 14, verticalLabelPadding: "0 0 4px", labelFontSize: 12 },
    Drawer: { paddingLG: 20, footerPaddingBlock: 10, footerPaddingInline: 20 },
  },
};

/** Độ rộng drawer form (sếp chốt): ~2/10 màn hình, mỗi field 1 hàng; tối thiểu 360px cho màn nhỏ (điện thoại: full, xem globals.css). */
export const DRAWER_NARROW = "max(360px, 20vw)";

/** Thay thế trực tiếp cho antd `Drawer` — mọi drawer trong app dùng cái này. */
export function AppDrawer(props: DrawerProps) {
  const touch = useIsTouch();
  return <ConfigProvider theme={touch ? undefined : COMPACT}>
    <Drawer {...props} rootClassName={props.rootClassName ? `app-drawer ${props.rootClassName}` : "app-drawer"} />
  </ConfigProvider>;
}
