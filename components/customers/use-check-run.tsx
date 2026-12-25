"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Progress } from "antd";
import { Sparkles } from "lucide-react";

import { BATCH } from "@/lib/booking-check";

const PARALLEL = 6; // số lô gửi AI cùng lúc
const MAX_ERRORS = 10; // số dòng lỗi tới mức này thì dừng (AI quá tải / hết token), không gọi tiếp vô ích
const RATE_WAIT = 20_000; // vượt 30 request / phút → chờ rồi gửi lại lô đó
const RATE_RETRIES = 3;

export type CheckBatch<T> = { checks?: T[]; error?: string };

/** Gửi 1 lô (≤ BATCH id) cho AI. `halted`: người dùng bấm Dừng / rời trang → thôi chờ. */
export async function requestChecks<T>(url: string, ids: string[], halted: () => boolean = () => false): Promise<CheckBatch<T>> {
  try {
    for (let retry = 0; ; retry++) {
      const res = await fetch(url, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }),
      });
      if (res.status !== 429 || retry >= RATE_RETRIES || halted()) return await res.json();
      await new Promise((done) => setTimeout(done, RATE_WAIT));
      if (halted()) return await res.json();
    }
  } catch (error) { // rớt mạng, hoặc máy chủ hết giờ trả về HTML
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/** Chạy AI cho cả danh sách theo lô, có tiến độ và nút Dừng — dùng chung Kiểm tra booking và Lý do chưa đặt lịch. */
export function useCheckRun<T>(url: string, onChecks: (checks: T[]) => void, onFinished: () => void) {
  const [run, setRun] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState<{ n: number; error: string } | null>(null);
  const stopped = useRef(false);
  useEffect(() => () => { stopped.current = true; }, []); // rời trang → thôi gửi lô mới

  const start = async (ids: string[]) => {
    stopped.current = false;
    setFailed(null);
    setRun({ done: 0, total: ids.length });
    const queue = Array.from({ length: Math.ceil(ids.length / BATCH) }, (_, i) => ids.slice(i * BATCH, (i + 1) * BATCH));
    let errors = 0;
    let lastError = "";
    const halted = () => stopped.current || errors >= MAX_ERRORS;
    await Promise.all(Array.from({ length: Math.min(PARALLEL, queue.length) }, async () => {
      for (let batch = queue.shift(); batch && !halted(); batch = queue.shift()) {
        const size = batch.length;
        const res = await requestChecks<T>(url, batch, halted);
        if (res.checks?.length) onChecks(res.checks);
        const missed = size - (res.checks?.length ?? 0);
        if (missed) { errors += missed; lastError = res.error ?? lastError; }
        setRun((r) => r && { ...r, done: r.done + size });
      }
    }));
    setRun(null);
    if (errors) setFailed({ n: errors, error: lastError });
    else if (!stopped.current) onFinished();
  };

  return { run, failed, start, stop: () => { stopped.current = true; } };
}

type Run = Pick<ReturnType<typeof useCheckRun>, "run" | "failed" | "start" | "stop">;

/** Nút chính của thanh lọc: chạy AI cho `todo`, đang chạy thì thành nút Dừng. */
export function RunButton({ run, start, stop, todo, disabled, label, stopLabel }: Pick<Run, "run" | "start" | "stop"> & {
  todo: string[];
  disabled?: boolean;
  label: string;
  stopLabel: string;
}) {
  if (run) return <Button onClick={stop}>{stopLabel}</Button>;
  return <Button type="primary" icon={<Sparkles className="size-4" />} disabled={!todo.length || disabled} onClick={() => start(todo)}>{label}</Button>;
}

/** Thanh tiến độ + cảnh báo các dòng chạy lỗi, đặt ngay dưới thanh lọc. */
export function RunStatus({ run, failed, running, failedText }: Pick<Run, "run" | "failed"> & {
  running: (r: { done: number; total: number }) => string;
  failedText: (f: { n: number; error: string }) => string;
}) {
  return <>
    {run && <div aria-live="polite" className="surface p-3 text-sm">
      {running(run)}
      <Progress percent={Math.round((run.done / run.total) * 100)} showInfo={false} size="small" />
    </div>}
    {failed && <Alert type="warning" showIcon closable title={failedText(failed)} />}
  </>;
}
