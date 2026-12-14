"use client";

import { useTranslations } from "next-intl";

import { StatusTag } from "@/components/common/cells";
import { BOOKING_STATUS_COLORS, VISIT_STATUS_COLORS, type BookingStatus, type VisitStatus } from "@/types/appointment";

/** Status lịch hẹn (Chưa đến / Đã đến / Đang thực hiện / Đã thực hiện / Đổi lịch) — dùng chung cột Sales Status. */
export function VisitStatusTag({ status }: { status: VisitStatus }) {
  const t = useTranslations("appointments.visitStatus");
  return <StatusTag color={VISIT_STATUS_COLORS[status]} label={t(status)} />;
}

/** Xác nhận đặt lịch (Chờ xác nhận / Đã xác nhận / Huỷ / Đổi lịch). */
export function BookingStatusTag({ status }: { status: BookingStatus }) {
  const t = useTranslations("appointments.bookingStatus");
  return <StatusTag color={BOOKING_STATUS_COLORS[status]} label={t(status)} />;
}
