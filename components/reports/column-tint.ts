import { cn } from "@/lib/utils";

/** Bảng nhiều cột của báo cáo: hàng tiêu đề và dòng Tổng cùng nền xám nhạt (màu ở globals.css). */
export const HEAD_GRAY = "head-gray";

/** Vạch dọc ở cột đầu mỗi nhóm; cột chính (`strong`) in đậm. */
export const groupCellClass = (first: boolean, strong?: boolean) => cn(first && "border-l! border-l-border!", strong && "font-semibold!");
