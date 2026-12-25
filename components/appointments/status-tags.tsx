"use client";

import { useTranslations } from "next-intl";

import { StatusTag } from "@/components/common/cells";
import { cn } from "@/lib/utils";
import { BOOKING_STATUS_COLORS, VISIT_STATUS_COLORS, type Appointment, type BookingStatus, type VisitStatus } from "@/types/appointment";

/** Status lịch hẹn (Chưa đến / Đã đến / Đang thực hiện / Đã thực hiện / Đã đến không mua / Đổi lịch) — dùng chung cột Sales Status. */
export function VisitStatusTag({ status }: { status: VisitStatus }) {
  const t = useTranslations("appointments.visitStatus");
  return <StatusTag color={VISIT_STATUS_COLORS[status]} label={t(status)} />;
}

/** Lý do "Đã đến không mua" + chi tiết, 1 dòng cắt "…"; lịch trạng thái khác → không hiện. */
export function NoPurchaseReasonText({ appointment: a, className }: {
  appointment: Pick<Appointment, "visit_status" | "no_purchase_reason" | "no_purchase_note">; className?: string;
}) {
  const t = useTranslations("appointments.noPurchaseReason");
  if (a.visit_status !== "no_purchase" || !a.no_purchase_reason) return null;
  const text = [t(a.no_purchase_reason), a.no_purchase_note].filter(Boolean).join(" · ");
  return <p title={text} className={cn("truncate text-xs text-muted-foreground", className)}>{text}</p>;
}

/** Chấm trước tên khách: xanh = khách mới, cam = khách cũ (đã đến trước lịch này). */
export function CustomerDot({ isNew }: { isNew: boolean }) {
  const t = useTranslations("appointments");
  const label = t(isNew ? "newCustomer" : "oldCustomer");
  return <span role="img" aria-label={label} title={label}
    className={cn("size-2 shrink-0 rounded-full", isNew ? "bg-success" : "bg-warning")} />;
}

/** Xác nhận đặt lịch (Chờ xác nhận / Đã xác nhận / Huỷ / Đổi lịch). */
export function BookingStatusTag({ status }: { status: BookingStatus }) {
  const t = useTranslations("appointments.bookingStatus");
  return <StatusTag color={BOOKING_STATUS_COLORS[status]} label={t(status)} />;
}
