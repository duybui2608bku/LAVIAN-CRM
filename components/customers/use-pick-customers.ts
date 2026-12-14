"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { loadPickCustomers, type PickCustomer } from "@/app/(app)/appointments/actions";
import { toast } from "@/lib/toast";

// Danh sách chọn khách (mọi khách, 4 cột) — tải 1 lần/phiên khi mở form, xoá sau khi tạo lịch (có thể vừa tạo khách mới).
let pickCache: Promise<PickCustomer[]> | null = null;
/** Danh sách khách cho ô chọn; chỉ tải khi `open`. */
export function usePickCustomers(open: boolean) {
  const t = useTranslations("common");
  const [list, setList] = useState<PickCustomer[]>([]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    pickCache ??= loadPickCustomers().catch((e: unknown) => { pickCache = null; throw e; });
    pickCache.then((rows) => { if (live) setList(rows); }, () => { if (live) toast.error(t("loadFailed")); });
    return () => { live = false; };
  }, [open, t]);
  return list;
}

export const clearPickCustomers = () => { pickCache = null; };
