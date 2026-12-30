"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Select, type TableProps } from "antd";
import dayjs from "dayjs";
import { FileUp, LoaderCircle } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";

import { importReviews, translateReviews } from "@/app/(app)/ratings/actions";
import { AppDrawer } from "@/components/common/app-drawer";
import { DASH } from "@/components/common/cells";
import { DataTable } from "@/components/common/data-table";
import { DateRangeFilter } from "@/components/common/date-range-filter";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { StatCard } from "@/components/common/stat-card";
import { Page, PageToolbar } from "@/components/layout/page";
import { AverageStars, RatingTabs, Stars } from "@/components/ratings/rating-parts";
import { useRangeNav } from "@/hooks/use-range-nav";
import type { DateRange } from "@/lib/date-presets";
import { parseReviewSheet, reviewText, type ExternalReview, type ReviewSource } from "@/lib/external-reviews";
import { LOW_STARS } from "@/lib/ratings";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** Đọc file .xlsx ngay trên trình duyệt (exceljs tải khi cần): sheet đầu tiên đúng mẫu. */
async function readReviewFile(file: File) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  for (const ws of wb.worksheets) {
    const cells: unknown[][] = [];
    ws.eachRow((row) => {
      const line: unknown[] = [];
      row.eachCell({ includeEmpty: true }, (cell, col) => { line[col - 1] = cell.value instanceof Date ? cell.value : cell.text; });
      cells.push(Array.from(line));
    });
    const parsed = parseReviewSheet(cells);
    if (parsed?.rows.length) return parsed;
  }
  return null;
}

/** Tab đánh giá của 1 nguồn ngoài (openspec `external-reviews`), chỉ quản trị viên. */
export function ExternalReviewsView({ source, sources, rows, range, pending }: {
  source: string; sources: ReviewSource[]; rows: ExternalReview[]; range: DateRange; pending: number;
}) {
  const t = useTranslations("ratings");
  const locale = useLocale();
  const format = useFormatter();
  const { range: shownRange, pending: loading, goRange } = useRangeNav(`/ratings?source=${source}`, range);
  const [stars, setStars] = useState<number | undefined>();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<ExternalReview | null>(null);
  const [importing, setImporting] = useState(false);
  const [translating, setTranslating] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const running = useRef(false);
  const mounted = useRef(true);

  // Dịch từng lượt tới khi hết; lượt không dịch thêm được bài nào thì dừng, mở lại trang sẽ thử tiếp.
  const translate = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setTranslating(true);
    try {
      while (mounted.current) {
        const res = await translateReviews(source);
        if (res.error !== undefined) { toast.error(res.error); break; }
        if (!res.left) break;
        if (!res.done) { toast.error(t("translateFailed")); break; }
      }
    } catch {
      toast.error(t("translateFailed"));
    } finally {
      running.current = false;
      setTranslating(false);
    }
  }, [source, t]);

  const hasPending = pending > 0;
  useEffect(() => {
    mounted.current = true;
    // Hoãn 1 nhịp: không setState ngay trong effect.
    const timer = hasPending ? setTimeout(() => void translate(), 0) : undefined;
    return () => { mounted.current = false; clearTimeout(timer); };
  }, [hasPending, translate]);

  async function importFile(file: File) {
    setImporting(true);
    try {
      const parsed = await readReviewFile(file).catch(() => null);
      if (!parsed) { toast.error(t("badFile")); return; }
      const res = await importReviews(source, parsed.rows);
      if (res.error !== undefined) { toast.error(res.error); return; }
      toast.success(t("imported", { count: res.changed }));
      void translate();
      if (parsed.skipped) toast.error(t("skipped", { count: parsed.skipped }));
    } catch {
      toast.error(t("importFailed"));
    } finally {
      setImporting(false);
    }
  }

  const text = (r: ExternalReview, field: "content" | "details" | "reply" | "author_info") => reviewText(r, field, locale);
  const needle = query.trim().toLowerCase();
  const shown = rows.filter((r) => (!stars || r.stars === stars)
    && (!needle || [r.author, text(r, "content"), text(r, "details")].some((s) => s.toLowerCase().includes(needle))));
  // Bảng chỉ hiện bài có chữ; ô số vẫn tính cả bài chỉ chấm sao để khớp điểm trên Google.
  const written = shown.filter((r) => r.content);
  const average = shown.length ? shown.reduce((n, r) => n + r.stars, 0) / shown.length : null;
  const low = shown.filter((r) => r.stars <= LOW_STARS).length;
  const day = (r: ExternalReview) => dayjs(r.reviewed_on).format("DD/MM/YYYY");

  const columns: TableProps<ExternalReview>["columns"] = [
    { title: t("reviewedOn"), width: 120, render: (_, r) => <span className="tabular-nums">{day(r)}</span> },
    { title: t("author"), width: 220, render: (_, r) => <div className="min-w-0 leading-tight">
      <div className="truncate font-medium">{r.author}</div>
      <div className="truncate text-xs text-muted-foreground">{text(r, "author_info")}</div>
    </div> },
    { title: t("stars"), width: 80, render: (_, r) => <Stars value={r.stars} /> },
    { title: t("content"), render: (_, r) => <div className="line-clamp-2 max-w-2xl wrap-break-word">{text(r, "content")}</div> },
    { title: t("details"), width: 280, render: (_, r) => <div className="line-clamp-2 text-xs text-muted-foreground">{text(r, "details") || DASH}</div> },
  ];

  return <Page>
    <RatingTabs active={source} sources={sources} />
    <PageToolbar>
      <Button type="primary" icon={<FileUp className="size-4" />} loading={importing} onClick={() => input.current?.click()}>{t("import")}</Button>
      <DateRangeFilter value={shownRange} onChange={goRange} />
      <SearchInput value={query} onChange={setQuery} placeholder={t("search")} />
      <Select allowClear placeholder={t("allStars")} value={stars} onChange={setStars}
        options={[5, 4, 3, 2, 1].map((n) => ({ value: n, label: t("starsOption", { count: n }) }))} />
      <ClearFilters show={!!(stars || query)} onClick={() => { setStars(undefined); setQuery(""); }} />
      {translating && <span role="status" className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden />{t("translating", { count: pending })}
      </span>}
    </PageToolbar>
    <input ref={input} type="file" accept=".xlsx" hidden aria-label={t("import")} onChange={(e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) void importFile(file);
    }} />
    <div className={cn("fade-load grid grid-cols-3 gap-3", loading && "is-loading")}>
      <StatCard label={t("count")} value={format.number(shown.length)} />
      <StatCard label={t("average")} value={<AverageStars value={average} />} />
      <StatCard label={t("low")} value={format.number(low)} tone={low ? "destructive" : "muted"} />
    </div>
    <DataTable<ExternalReview> columns={columns} dataSource={written} loading={loading} empty={t("empty")}
      mobileCard={(r) => <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex min-w-0 items-center justify-between gap-2"><span className="truncate font-medium">{r.author}</span><Stars value={r.stars} /></div>
        <span className="text-xs text-muted-foreground tabular-nums">{day(r)}</span>
        <div className="line-clamp-3 text-sm wrap-break-word">{text(r, "content")}</div>
      </div>}
      onRow={(r) => ({ onClick: () => setOpen(r), className: "cursor-pointer" })} />
    <AppDrawer open={!!open} onClose={() => setOpen(null)} size={480} title={t("detail")}>
      {open && <div className="flex flex-col gap-4 text-sm leading-relaxed">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0"><div className="font-medium wrap-break-word">{open.author}</div>
            <div className="text-xs text-muted-foreground">{text(open, "author_info")}</div></div>
          <Stars value={open.stars} />
        </div>
        <p className="m-0 wrap-break-word whitespace-pre-line">{text(open, "content")}</p>
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-border pt-4 text-xs">
          <dt className="text-muted-foreground">{t("reviewedOn")}</dt><dd className="m-0 tabular-nums">{day(open)}</dd>
          <dt className="text-muted-foreground">{t("details")}</dt><dd className="m-0 wrap-break-word">{text(open, "details") || DASH}</dd>
          <dt className="text-muted-foreground">{t("reply")}</dt><dd className="m-0 wrap-break-word whitespace-pre-line">{text(open, "reply") || DASH}</dd>
        </dl>
      </div>}
    </AppDrawer>
  </Page>;
}
