"use client";

import { useEffect } from "react";
import { Select } from "antd";
import { useLocale } from "next-intl";

import { LocaleFlag } from "@/components/common/locale-flag";
import { isLocale, locales, localeLabels, type Locale } from "@/i18n/config";

// Ngôn ngữ lead form đi theo ?lang= (proxy.ts) — iframe SMAX khác site nên không dựa cookie.
// Nhớ lựa chọn trên máy (localStorage, như Telesales đã chọn) để lần mở sau tự áp dụng.
const LANG_KEY = "lavian-lead-lang";

const openIn = (lang: Locale) => {
  const url = new URL(window.location.href);
  url.searchParams.set("lang", lang);
  // Tải lại cả trang: layout gốc (messages, antd/dayjs locale) chỉ đổi khi render lại từ server.
  window.location.replace(url);
};

export function LanguageSelect() {
  const locale = useLocale() as Locale;

  // URL chưa chỉ định ngôn ngữ → dùng lựa chọn đã nhớ (nếu khác ngôn ngữ đang hiện).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("lang")) return;
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (isLocale(saved) && saved !== locale) openIn(saved);
    } catch {}
  }, [locale]);

  return (
    <Select
      value={locale}
      aria-label="Language"
      className="w-20 shrink-0"
      popupMatchSelectWidth={false}
      onChange={(v: Locale) => {
        try {
          localStorage.setItem(LANG_KEY, v);
        } catch {}
        openIn(v);
      }}
      options={locales.map((l) => ({
        value: l,
        title: localeLabels[l],
        label: (
          <span className="flex items-center gap-1.5">
            <LocaleFlag locale={l} />
            {l.toUpperCase()}
          </span>
        ),
      }))}
    />
  );
}
