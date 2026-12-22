"use client";

import { useLinkStatus } from "next/link";

import { cn } from "@/lib/utils";

/**
 * Chấm nhỏ báo "đang mở" trên link menu vừa bấm. Menu tắt prefetch (hạn mức Vercel) nên phải chờ 1 lượt gọi server mới thấy
 * khung xương — chấm này báo ngay là đã nhận bấm. Đặt bên trong <Link>; luôn chiếm chỗ nên không xô chữ.
 */
export function LinkPending({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return <span aria-hidden className={cn("link-pending", pending && "is-pending", className)} />;
}
