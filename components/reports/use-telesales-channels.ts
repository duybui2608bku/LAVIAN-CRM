"use client";

import * as React from "react";

import type { TelesalesChannelsResponse } from "@/app/api/telesales-channels/route";
import type { DateRange } from "@/lib/date-presets";
import { fetchSmax } from "@/lib/fetch-smax";

/**
 * Khách mới SMAX của kỳ và người đang xem; null = đang tải. Gọi riêng vì SMAX mất vài giây, `reloads` tăng = bấm Tải lại.
 * `ready` false = chưa gọi: SMAX dễ nghẽn nên các lượt trên cùng trang chờ nhau, không gọi cùng lúc.
 */
export function useTelesalesChannels({ from, to }: DateRange, staff: string, reloads: number, ready = true): TelesalesChannelsResponse | null {
  const query = new URLSearchParams({ from, to, staff }).toString();
  const key = `${query}|${reloads}`;
  const [state, setState] = React.useState<{ key: string; res: TelesalesChannelsResponse } | null>(null);
  const enabled = ready || state?.key === key; // đã có số thì không tải lại khi `ready` đổi
  React.useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    void fetchSmax<TelesalesChannelsResponse>(`/api/telesales-channels?${query}`, ctrl.signal, (res) => setState({ key, res }));
    return () => ctrl.abort();
  }, [query, key, enabled]);
  return state?.key === key ? state.res : null;
}
