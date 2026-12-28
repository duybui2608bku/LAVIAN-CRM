"use client";

import { useRef, useState } from "react";
import { Button, Input, Rate } from "antd";
import { Check, CircleCheck, Headset, MapPin, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

import { submitRating } from "@/app/review/actions";
import { UserAvatar } from "@/components/common/user-avatar";
import { Logo } from "@/components/layout/logo";
import { LanguageSelect } from "@/components/lead-form/language-select";
import { COMMENT_MAX, missingParts, RATING_PARTS, type RatingInput, type RatingPart, type RatingStaff } from "@/lib/ratings";
import { toast } from "@/lib/toast";

const ICONS = { sales: Headset, master: Sparkles, place: MapPin } as const;
const EMPTY: RatingInput = {
  sales_id: "", sales_stars: 0, sales_comment: "", master_id: "", master_stars: 0, master_comment: "", place_stars: 0, place_comment: "",
};

/** Form đánh giá cho khách: 1 trang, ít chữ. Ô góp ý chỉ hiện sau khi chấm sao. */
export function ReviewForm({ staff }: { staff: Record<"sales" | "master", RatingStaff[]> }) {
  const t = useTranslations("review");
  const [form, setForm] = useState(EMPTY);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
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
      const { error } = await submitRating(form);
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
      <main role="status" className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
        <CircleCheck className="size-16 text-success" strokeWidth={1.5} aria-hidden />
        <h1 className="text-2xl font-semibold">{t("thanks")}</h1>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-col gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3">
        <Logo className="size-11 shrink-0 rounded-lg bg-white" />
        <h1 className="min-w-0 flex-1 text-xl font-semibold tracking-tight">{t("title")}</h1>
        <LanguageSelect />
      </header>

      {RATING_PARTS.map((part) => {
        const Icon = ICONS[part];
        const error = tried && missing[part];
        const label = t(part);
        return (
          <section key={part} ref={(el) => { sections.current[part] = el; }} tabIndex={-1} aria-label={label}
            className={`surface flex flex-col gap-3 p-4 outline-none ${error ? "border-destructive!" : ""}`}>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Icon className="size-5 shrink-0 text-primary" aria-hidden />
              {label}
            </h2>
            {part !== "place" && (
              <StaffPicker name={part} label={t(`${part}Pick`)} staff={staff[part]} value={form[`${part}_id`]} onChange={(id) => set({ [`${part}_id`]: id })} />
            )}
            <Rate allowClear={false} aria-label={label} value={form[`${part}_stars`]} onChange={(n) => set({ [`${part}_stars`]: n })}
              className="self-center text-[40px]!" />
            {form[`${part}_stars`] > 0 && (
              <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} maxLength={COMMENT_MAX} aria-label={`${label}: ${t("comment")}`} placeholder={t("comment")}
                value={form[`${part}_comment`]} onChange={(e) => set({ [`${part}_comment`]: e.target.value })} />
            )}
            {error && <p role="alert" className="text-center text-sm text-destructive">{error === "stars" ? t("needStars") : t(`${part as "sales" | "master"}Pick`)}</p>}
          </section>
        );
      })}

      <div className="sticky bottom-0 z-10 -mx-4 mt-auto border-t border-border bg-background/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
        <Button type="primary" size="large" block className="h-12! font-semibold" loading={sending} onClick={() => void submit()}>
          {t("submit")}
        </Button>
      </div>
    </main>
  );
}

/** Chọn người bằng ảnh: radio thật nên dùng được bàn phím và trình đọc màn hình. */
function StaffPicker({ name, label, staff, value, onChange }: {
  name: string;
  label: string;
  staff: RatingStaff[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-2">
      {staff.map((s) => (
        <label key={s.id}
          className="relative flex min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-transparent px-1 py-2 transition-colors active:bg-muted has-checked:border-primary has-checked:bg-primary/8 has-focus-visible:ring-2 has-focus-visible:ring-primary">
          <input type="radio" name={name} className="peer sr-only" checked={value === s.id} onChange={() => onChange(s.id)} />
          <UserAvatar src={s.avatar_url} size={48} />
          <span className="w-full truncate text-center text-sm peer-checked:font-semibold">{s.name}</span>
          <Check className="absolute top-1 right-1 hidden size-4 rounded-full bg-primary p-0.5 text-primary-foreground peer-checked:block" strokeWidth={3} aria-hidden />
        </label>
      ))}
    </div>
  );
}
