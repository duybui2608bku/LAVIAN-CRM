"use client";

import { createContext, useContext, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { SHEET_COOKIE } from "@/lib/sheet-data";

/**
 * Bật/tắt dữ liệu nhập từ Google Sheet cũ (`sheet_ref`) trên toàn app. Mặc định ẩn.
 * Lưu cookie → trang server (lịch hẹn, booking, báo cáo telesales) đọc lại; bật/tắt thì refresh để tải lại dữ liệu.
 */
const SheetDataContext = createContext<{ show: boolean; pending: boolean; setShow: (show: boolean) => void }>({
  show: false,
  pending: false,
  setShow: () => {},
});

export function SheetDataProvider({ initial, children }: { initial: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const [show, setState] = useState(initial);
  const [pending, startTransition] = useTransition();
  const setShow = (next: boolean) => {
    setState(next);
    document.cookie = `${SHEET_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
    startTransition(() => router.refresh());
  };
  return <SheetDataContext value={{ show, pending, setShow }}>{children}</SheetDataContext>;
}

export const useSheetData = () => useContext(SheetDataContext);
