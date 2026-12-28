"use client";

import { createContext, useContext, useMemo, useState } from "react";

import { CURRENCY_COOKIE, FALLBACK_RATE, type Currency, type Money } from "@/lib/currency";

const CurrencyContext = createContext<Money & { setCurrency: (currency: Currency) => void }>({
  currency: "VND",
  rate: FALLBACK_RATE,
  setCurrency: () => {},
});

/** Loại tiền chọn ở header, dùng chung cả CRM. Lưu cookie để lần mở sau và Trợ lý CRM (server) đọc lại. */
export function CurrencyProvider({ initial: { currency: saved, rate }, children }: { initial: Money; children: React.ReactNode }) {
  const [currency, setState] = useState(saved);
  const value = useMemo(() => ({
    currency,
    rate,
    setCurrency: (next: Currency) => {
      setState(next);
      document.cookie = `${CURRENCY_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    },
  }), [currency, rate]);
  return <CurrencyContext value={value}>{children}</CurrencyContext>;
}

export const useCurrency = () => useContext(CurrencyContext);
