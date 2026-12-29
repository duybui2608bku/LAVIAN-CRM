"use client";

import { useRef, useState } from "react";
import { Button, ConfigProvider, Input, Rate, type ThemeConfig } from "antd";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { submitRating } from "@/app/review/actions";
import { UserAvatar } from "@/components/common/user-avatar";
import { Logo } from "@/components/layout/logo";
import { COMMENT_MAX, missingParts, RATING_PARTS, type RatingInput, type RatingPart, type RatingStaff, type ReviewVisit } from "@/lib/ratings";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const EMPTY: RatingInput = {
  sales_id: "", sales_stars: 0, sales_comment: "", master_id: "", master_stars: 0, master_comment: "", place_stars: 0, place_comment: "",
};

// Màu theo logo (tím + vàng), khớp biến của `.review-page` ở globals.css.
const THEME: ThemeConfig = {
  cssVar: { key: "css-var-review" },
  token: { colorPrimary: "#5b2a80" },
  components: { Rate: { starColor: "#d6a324", starBg: "#e4dfe9" } },
};

/** Logo tròn: ảnh gốc có viền trắng quanh vòng tròn nên phóng to rồi cắt. */
const Mark = ({ className }: { className: string }) => (
  <span className={cn("block overflow-hidden rounded-full ring-1 ring-[#d6a324]/60", className)}><Logo className="size-full scale-[1.2]" /></span>
);

/**
 * Form đánh giá cho khách: 1 trang, ít chữ. Chọn người xong mới hiện sao, chấm sao xong mới hiện ô góp ý.
 * `visit` = link riêng của lịch: người đã biết hiện sẵn, chỉ chọn người còn thiếu.
 */
export function ReviewForm({ staff, visit }: { staff: Record<"sales" | "master", RatingStaff[]>; visit: ReviewVisit | null }) {
  const t = useTranslations("review");
  const [form, setForm] = useState<RatingInput>({ ...EMPTY, sales_id: visit?.sales?.id ?? "", master_id: visit?.master?.id ?? "" });
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(visit?.rated ?? false);
  const sections = useRef<Partial<Record<RatingPart, HTMLElement | null>>>({});
  const set = (patch: Partial<RatingInput>) => setForm((f) => ({ ...f, ...patch }));
  const missing = missingParts(form);

  const submit = async () => {
    setTried(true);
    const first = RATING_PARTS.find((p) => missing[p]);
    if (first) {
      sections.current[first]?.scrollIntoView({ block: "center" });
      sections.current[first]?.focus({ preventScroll: true });
      return;
    }
    setSending(true);
    try {
      const { error } = await submitRating(form, visit?.id);
      if (error) toast.error(error);
      else setDone(true);
    } catch {
      toast.error(t("error")); // mất mạng
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <main role="status" className="review-page review-hero flex min-h-svh flex-col items-center justify-center gap-5 p-6 text-center">
        <Mark className="size-28" />
        <h1 className="review-title text-3xl">{t("thanks")}</h1>
      </main>
    );
  }

  return (
    <ConfigProvider theme={THEME}>
      <main className="review-page mx-auto flex min-h-svh w-full max-w-md flex-col bg-card">
        <header className="review-hero flex items-center justify-center gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-8">
          <Mark className="size-14 shrink-0" />
          <h1 className="review-title text-2xl">{t("title")}</h1>
        </header>

        <div className="-mt-5 flex-1 divide-y divide-border rounded-t-3xl bg-card px-4 pt-1">
          {RATING_PARTS.map((part) => {
            const lack = missing[part];
            const error = tried && lack;
            const label = t(part);
            const stars = form[`${part}_stars`];
            const known = part !== "place" && visit?.[part];
            return (
              <section key={part} ref={(el) => { sections.current[part] = el; }} tabIndex={-1} aria-label={label}
                className="flex flex-col items-center gap-2 py-3.5 outline-none">
                <h2 className="text-center text-lg font-semibold">{label}</h2>
                {known ? (
                  <div className="flex flex-col items-center gap-1.5">
                    <UserAvatar src={known.avatar_url} size={64} />
                    <span className="font-semibold text-primary">{known.name}</span>
                  </div>
                ) : part !== "place" && (
                  <StaffPicker name={part} label={t(`${part}Pick`)} staff={staff[part]} value={form[`${part}_id`]} onChange={(id) => set({ [`${part}_id`]: id })} />
                )}
                {/* Câu nhắc và hàng sao thay nhau trong cùng 1 chỗ → chọn người không làm trang nhảy. */}
                <div className="flex h-11 items-center">
                  {part !== "place" && lack === "person" ? (
                    <p role={error ? "alert" : undefined} className={cn("text-sm", error ? "font-medium text-destructive" : "text-muted-foreground")}>{t(`${part}Pick`)}</p>
                  ) : (
                    <Rate allowClear={false} aria-label={label} value={stars} onChange={(n) => set({ [`${part}_stars`]: n })} className="review-stars text-[38px]!" />
                  )}
                </div>
                {error === "stars" && <p role="alert" className="text-sm font-medium text-destructive">{t("needStars")}</p>}
                {stars > 0 && (
                  <Input.TextArea variant="filled" autoSize={{ minRows: 1, maxRows: 5 }} maxLength={COMMENT_MAX} aria-label={`${label}: ${t("comment")}`} placeholder={t("comment")}
                    value={form[`${part}_comment`]} onChange={(e) => set({ [`${part}_comment`]: e.target.value })} />
                )}
              </section>
            );
          })}
        </div>

        <div className="sticky bottom-0 z-10 bg-card/95 px-4 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
          <Button type="primary" shape="round" size="large" block className="h-12! font-semibold" loading={sending} onClick={() => void submit()}>
            {t("submit")}
          </Button>
        </div>
      </main>
    </ConfigProvider>
  );
}

/** Chọn người bằng ảnh: radio thật nên dùng được bàn phím và trình đọc màn hình. Chọn 1 người thì những người khác mờ đi. */
function StaffPicker({ name, label, staff, value, onChange }: {
  name: string;
  label: string;
  staff: RatingStaff[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-full flex-wrap justify-center gap-y-2">
      {staff.map((s) => {
        const on = value === s.id;
        return (
          <label key={s.id} className={cn("relative flex w-1/4 min-w-0 cursor-pointer flex-col items-center gap-1.5 px-0.5 transition-opacity", value && !on && "opacity-45")}>
            <input type="radio" name={name} className="peer sr-only" checked={on} onChange={() => onChange(s.id)} />
            <span className={cn("relative rounded-full ring-2 ring-offset-2 ring-offset-card transition-shadow peer-focus-visible:ring-foreground", on ? "ring-primary" : "ring-transparent")}>
              <UserAvatar src={s.avatar_url} size={56} />
              {on && <Check className="absolute -right-0.5 -bottom-0.5 size-5 rounded-full border-2 border-card bg-primary p-0.5 text-primary-foreground" strokeWidth={3.5} aria-hidden />}
            </span>
            <span className={cn("w-full truncate text-center text-sm", on && "font-semibold text-primary")}>{s.name}</span>
          </label>
        );
      })}
    </div>
  );
}
