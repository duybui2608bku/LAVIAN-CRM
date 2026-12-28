"use client";

import { Select } from "antd";
import { useTranslations } from "next-intl";

import { useCurrency } from "@/components/common/currency";
import { LocaleFlag } from "@/components/common/locale-flag";
import { formatRupiah, formatVnd, type Currency } from "@/lib/currency";

const OPTIONS = ([["IDR", "id"], ["VND", "vi"]] as const).map(([value, flag]) => ({
  value,
  label: <span className="flex items-center gap-1.5 font-medium"><LocaleFlag locale={flag} className="max-sm:hidden" />{value}</span>,
}));

/** Chọn loại tiền hiển thị + tỷ giá đang dùng ở header. Điện thoại: tỷ giá nằm trong danh sách mở ra vì thanh trên hẹp. */
export function CurrencySelect() {
  const t = useTranslations("common");
  const { currency, rate, setCurrency } = useCurrency();
  const text = `${formatRupiah(1000)} = ${formatVnd(1000 * rate)}`;
  return (
    <span className="flex items-center gap-1">
      <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums max-lg:hidden" title={t("exchangeRate")}>{text}</span>
      <Select<Currency>
        variant="borderless"
        aria-label={t("currency")}
        value={currency}
        onChange={setCurrency}
        options={OPTIONS}
        popupMatchSelectWidth={false}
        placement="bottomRight"
        className="max-lg:h-11"
        popupRender={(menu) => <>
          {menu}
          <div className="border-t border-border px-3 py-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums lg:hidden">{text}</div>
        </>}
      />
    </span>
  );
}
