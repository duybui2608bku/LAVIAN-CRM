import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { defaultLocale, isLocale, LOCALE_COOKIE } from "./config";
import en from "../messages/en.json";

// Chế độ "without i18n routing": locale lấy từ cookie, URL không đổi.
// id.json trộn lên en: khoá mới chỉ thêm vào en/vi chưa kịp dịch vẫn hiện tiếng Anh thay vì lỗi.
export default getRequestConfig(async () => {
  const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(cookie) ? cookie : defaultLocale;
  const messages = (await import(`../messages/${locale}.json`)).default;

  return {
    locale,
    messages: locale === "id" ? mergeDeep(en, messages) : messages,
  };
});

type Messages = { [key: string]: string | Messages };

function mergeDeep(base: Messages, over: Messages): Messages {
  const out: Messages = { ...base };
  for (const [k, v] of Object.entries(over)) {
    const b = out[k];
    out[k] = typeof v === "object" && typeof b === "object" ? mergeDeep(b, v) : v;
  }
  return out;
}
