"use client";

import { Button, Grid } from "antd";
import { useTranslations } from "next-intl";

import { AppDrawer, DRAWER_NARROW } from "@/components/common/app-drawer";

/**
 * Khung chung cho mọi form tạo/sửa bản ghi: Drawer bên phải, footer canh phải
 * "Huỷ" + nút chính. Trang chỉ lo nội dung `<Form>` và gọi `onSubmit`
 * (thường là `form.submit()`). Không truyền `onSubmit` = drawer CHỈ XEM: không nút Huỷ/Lưu
 * (đóng bằng nút X), footer chỉ còn `footerExtra` nếu có.
 */
export function FormDrawer({
  open,
  title,
  submitText,
  pending,
  width,
  onSubmit,
  onClose,
  footerExtra,
  beside,
  push,
  children,
}: {
  open: boolean;
  /** Bỏ trống = header chỉ còn nút X (sếp bỏ tiêu đề kiểu "Sửa khách hàng"); chỉ truyền khi mang thông tin (tên, trạng thái). */
  title?: React.ReactNode;
  submitText?: string;
  pending?: boolean;
  /** Bỏ trống = `DRAWER_NARROW` (form 1 cột). Chỉ truyền px cho drawer có bảng / giỏ hàng cần rộng. */
  width?: number;
  onSubmit?: () => void;
  onClose: () => void;
  /** Nút phụ canh trái footer (vd. Xác nhận, Trả tour). */
  footerExtra?: React.ReactNode;
  /**
   * Mở sát bên trái 1 drawer khác rộng `beside` px, rộng `width` (tối đa phần màn hình còn lại) — drawer kia vẫn nhìn thấy
   * (vd. thêm DV cạnh drawer thẻ).
   * Màn hình < xl: mở đè như thường. Không render lồng trong drawer kia (antd sẽ đẩy nó sang trái).
   */
  beside?: number;
  /** false = drawer con lồng bên trong (vd. Thêm dịch vụ / Tour trong drawer lịch hẹn) không đẩy drawer này sang trái. */
  push?: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("common");
  const xl = Grid.useBreakpoint().xl;
  const side = beside && xl ? beside : 0;
  const w = width ? `${width}px` : DRAWER_NARROW;
  return (
    <AppDrawer
      open={open}
      onClose={onClose}
      size={side ? `min(${w}, calc(100vw - ${side}px))` : w}
      styles={side ? { wrapper: { right: side } } : undefined}
      destroyOnHidden
      push={push}
      title={title}
      closable={!pending}
      mask={side ? false : { closable: !pending }}
      // Không mask thì antd tắt focus trap → drawer kia (có mask, đang khoá focus) giật focus về, ô nhập ở đây không gõ được.
      // Bật trap: khoá mở sau thắng, focus ở trong drawer này tới khi đóng.
      focusable={side ? { trap: true } : undefined}
      footer={
        onSubmit || footerExtra ? (
          // Điện thoại: nút giãn đều cho dễ chạm; ẩn "Huỷ" (header đã có nút đóng).
          <div className="flex flex-wrap items-center gap-2 max-sm:[&>*]:flex-1">
            {footerExtra}
            {onSubmit && (
              <>
                <Button className="ms-auto max-sm:hidden!" onClick={onClose} disabled={pending}>
                  {t("cancel")}
                </Button>
                <Button type="primary" loading={pending} onClick={onSubmit}>
                  {submitText ?? t("save")}
                </Button>
              </>
            )}
          </div>
        ) : null
      }
    >
      {children}
    </AppDrawer>
  );
}
