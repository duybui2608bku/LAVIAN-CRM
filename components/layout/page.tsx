import { PageTransition } from "@/components/layout/page-transition";
import { cn } from "@/lib/utils";

/** Padding + nhịp dọc của trang — khung xương (`app/(app)/loading.tsx`) dùng cùng để không xô lệch khi trang hiện ra. `pb-20`: chỗ cho nút Trợ lý CRM, không che phân trang. */
export const PAGE_LAYOUT = "flex w-full flex-1 flex-col gap-4 p-4 pb-20 sm:px-6 sm:pt-5";

/**
 * Shell chung cho mọi trang trong `app/(app)`.
 * Một chỗ duy nhất quy định padding + nhịp dọc của trang — trang con KHÔNG tự
 * đặt lại `p-*`/`gap-*` để tránh trôi mỗi nơi một kiểu.
 */
export function Page({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <PageTransition className={cn(PAGE_LAYOUT, className)}>
      {children}
    </PageTransition>
  );
}

/**
 * Tiêu đề trang + nút thao tác (nằm bên trái, ngay sau tiêu đề). Trang con không tự viết `<h1>`.
 * Không có dòng phụ đề (bỏ toàn bộ subtitle 2026-11-19).
 */
export function PageHeader({
  title,
  actions,
}: {
  title: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0">
        {/* Thẻ thuần (không Typography.Title): file này render cả ở Server
            Component, nơi không "chấm" vào export client của antd được. */}
        <h1 className="truncate text-xl font-semibold tracking-tight">{title}</h1>
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:[&>*]:flex-1">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Hàng bộ lọc. Thứ tự: nút chính → khoảng ngày → tìm kiếm → ô chọn → Xoá bộ lọc; lọc nhanh dùng FilterTabs ở hàng trên.
 * Bề rộng ô chọn / ô ngày và lưới 2 cột trên điện thoại do `.page-toolbar` (globals.css) lo — trang con không tự đặt `w-*`.
 */
export function PageToolbar({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("page-toolbar", className)}>
      {children}
    </div>
  );
}
