"use client"; // Skeleton.Input/Button là thuộc tính của export client — không chấm được ở server

import { Skeleton } from "antd";

import { RowsSkeleton } from "@/components/common/data-table";
import { PAGE_LAYOUT } from "@/components/layout/page";
import { cn } from "@/lib/utils";

/**
 * Khung xương cho mọi trang trong shell, xếp đúng nhịp trang danh sách: tiêu đề → hàng lọc → bảng.
 * Hiện dần sau một nhịp ngắn (`page-loading`) nên trang tải nhanh không bị nháy.
 * ponytail: một khung dùng chung; tách riêng theo route nếu bố cục lệch hẳn.
 */
export default function Loading() {
  return (
    <div className={cn(PAGE_LAYOUT, "page-loading")} aria-busy="true">
      <Skeleton.Input active size="small" />
      <div className="flex flex-wrap gap-2 max-sm:flex-col">
        <Skeleton.Button active style={{ width: 120 }} />
        <Skeleton.Input active style={{ width: 240 }} />
        <Skeleton.Input active className="max-sm:hidden" style={{ width: 176 }} />
      </div>
      <div className="surface px-3.5"><RowsSkeleton rows={8} /></div>
    </div>
  );
}
