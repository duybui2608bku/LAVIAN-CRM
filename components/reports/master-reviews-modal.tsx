"use client";

import { Modal } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";

import { NamePhone } from "@/components/common/name-phone";
import { Stars } from "@/components/ratings/rating-parts";
import type { MasterReview } from "@/lib/master-report";

/** Từng đánh giá đứng sau một con số ở bảng Chi tiết theo Master (chỉ quản trị viên có dữ liệu này). */
export function MasterReviewsModal({ title, reviews, masterName, onClose }: {
  title: string;
  reviews: MasterReview[];
  /** Dòng Tổng gồm nhiều Master → ghi thêm tên ở từng đánh giá. */
  masterName?: (id: string) => string | null | undefined;
  onClose: () => void;
}) {
  const t = useTranslations("masterReport");
  return (
    <Modal open centered width={520} footer={null} title={title} onCancel={onClose}
      styles={{ body: { maxHeight: "min(640px, calc(100dvh - 160px))", overflowY: "auto" } }}>
      <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
        {reviews.map((r) => (
          <li key={r.id} className="flex flex-col gap-1.5 py-3">
            <div className="flex items-start justify-between gap-3">
              <NamePhone name={r.customer?.full_name ?? t("rating.anonymous")} phone={r.customer?.phone} />
              <Stars value={r.master_stars} />
            </div>
            {r.master_comment ? <p className="m-0 text-sm wrap-break-word whitespace-pre-line">{r.master_comment}</p> : null}
            <span className="text-xs text-muted-foreground tabular-nums">
              {dayjs(r.created_at).format("DD/MM/YYYY HH:mm")}{masterName ? ` · ${masterName(r.master_id) ?? "—"}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
