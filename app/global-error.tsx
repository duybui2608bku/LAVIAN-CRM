"use client"; // Error boundary phải là Client Component

import { useSyncExternalStore } from "react";

import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from "@/i18n/config";

// Thay thế root layout → nằm NGOÀI NextIntlClientProvider nên tự giữ 3 bản dịch (khớp `errors.*` trong messages)
// và tự đọc cookie ngôn ngữ. Phải tự khai báo <html>/<body>.
const TEXT: Record<Locale, { title: string; body: string; retry: string }> = {
  vi: { title: "Đã có lỗi xảy ra", body: "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.", retry: "Thử lại" },
  en: { title: "Something went wrong", body: "An unexpected error occurred. Please try again.", retry: "Try again" },
  id: { title: "Terjadi kesalahan", body: "Terjadi kesalahan tak terduga. Silakan coba lagi.", retry: "Coba lagi" },
};

const cookieLocale = (): Locale => {
  const v = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`))?.[1];
  return isLocale(v) ? v : defaultLocale;
};

export default function GlobalError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const locale = useSyncExternalStore(() => () => {}, cookieLocale, () => defaultLocale);
  const t = TEXT[locale];
  return (
    <html lang={locale}>
      <body className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center font-sans antialiased">
        <h2 className="text-xl font-semibold tracking-tight">{t.title}</h2>
        <p className="max-w-md text-muted-foreground">{t.body}</p>
        <button
          onClick={() => unstable_retry()}
          className="h-8 rounded-lg border px-3 text-sm hover:bg-muted"
        >
          {t.retry}
        </button>
      </body>
    </html>
  );
}
