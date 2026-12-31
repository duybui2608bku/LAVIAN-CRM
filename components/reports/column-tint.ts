import { cn } from "@/lib/utils";

/** Bảng nhiều cột của báo cáo: hàng tiêu đề và dòng Tổng cùng nền xám nhạt (màu ở globals.css). */
export const HEAD_GRAY = "head-gray";

/** Vạch dọc ở cột đầu mỗi nhóm; cột chính (`strong`) in đậm. */
export const groupCellClass = (first: boolean, strong?: boolean) => cn(first && "border-l! border-l-border!", strong && "font-semibold!");

/** Như trên nhưng vạch đậm hơn viền thường, cho bảng có hàng tên nhóm: vẫn rõ trên nền xám. */
export const groupLineClass = (first: boolean, strong?: boolean) => cn(groupCellClass(first, strong), first && "border-l-foreground/15!");

/** Ô tên nhóm. Ant Design bỏ viền dưới của ô gộp cột nên tự thêm. */
export const GROUP_HEAD = cn(groupLineClass(true), "border-b! border-b-foreground/15!");
