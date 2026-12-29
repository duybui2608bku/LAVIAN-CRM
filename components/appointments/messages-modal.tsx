"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Empty, Modal, Spin } from "antd";
import dayjs from "dayjs";
import { ExternalLink, Languages, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { getChatSummary, getOtherChats, translateChat } from "@/app/(app)/appointments/actions";
import { summarizeCustomerChat } from "@/app/(app)/customers/customer-360-actions";
import { ChatBubbles } from "@/components/appointments/chat-bubbles";
import { StatusTag } from "@/components/common/cells";
import { FilterTabs } from "@/components/common/filter-tabs";
import { useCustomerMessages } from "@/components/customers/customer-360/use-customer-messages";
import { toast } from "@/lib/toast";
import { waNumber } from "@/lib/wa";

export type MessagesCustomer = { id: string; full_name: string; thread_link?: string | null };

/**
 * Modal xem nhanh các tin SMAX gần nhất với khách (MESSAGE_LIMIT): khách bên trái, Lavian bên phải, cũ → mới.
 * Khách có tin ở kênh WA / IG khác (cùng SĐT) → nút chuyển kênh. Giao diện tiếng Việt → nút AI dịch hội thoại đang xem.
 * Cột phải: bản tóm tắt AI đã lưu; chưa có → nút tạo (lưu chung với popup 360°).
 */
export function MessagesModal({ customer, onClose }: {
  customer: MessagesCustomer | null;
  onClose: () => void;
}) {
  const t = useTranslations("appointments");
  const ta = useTranslations("c360.messages.ai");
  const locale = useLocale();
  const { data, error, isPending } = useCustomerMessages(customer?.id);
  const others = useQuery({
    queryKey: ["smax-other-chats", customer?.id],
    enabled: !!customer,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await getOtherChats(customer!.id);
      if (res.error) throw new Error(res.error);
      return res.chats ?? [];
    },
  });
  // Kênh đang xem + bật dịch, gắn với từng khách: mở khách khác thì về hội thoại đang gắn, bản gốc (không tự gọi AI).
  const [view, setView] = useState<{ id?: string; link?: string; vi?: boolean }>({});
  const { link, vi = false } = view.id === customer?.id ? view : {};
  const change = (patch: { link?: string; vi?: boolean }) => setView({ link, vi, ...patch, id: customer?.id });
  const other = others.data?.find((c) => c.link === link);
  const messages = other?.messages ?? data;
  const openLink = other?.link ?? customer?.thread_link;

  const texts = (messages ?? []).filter((m) => m.text).map(({ id, out, text }) => ({ id, out, text }));
  const translation = useQuery({
    queryKey: ["chat-vi", customer?.id, other?.link ?? "", texts.at(-1)?.id],
    enabled: vi && locale === "vi" && texts.length > 0,
    staleTime: Infinity,
    retry: false, // AI trả phí: lỗi thì người dùng bấm lại
    queryFn: async () => {
      const res = await translateChat(texts);
      if (res.error) throw new Error(res.error);
      return res.texts ?? {};
    },
  });
  const translated = vi ? translation.data : undefined;
  const shown = translated ? messages?.map((m) => ({ ...m, text: translated[m.id] ?? m.text })) : messages;
  const summary = useQuery({
    queryKey: ["chat-summary", customer?.id],
    enabled: !!customer,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await getChatSummary(customer!.id);
      if (res.error) throw new Error(res.error);
      return res.summary ?? null;
    },
  });
  const qc = useQueryClient();
  // Ghi kết quả theo id khách lúc bấm: đang chạy mà mở khách khác thì không lẫn.
  const create = useMutation({
    mutationFn: async (id: string) => {
      const res = await summarizeCustomerChat(id);
      if (res.error) throw new Error(res.error);
      return res.summary ?? null;
    },
    onSuccess: (saved, id) => {
      qc.setQueryData(["chat-summary", id], saved);
      void qc.invalidateQueries({ queryKey: ["customer-360", id] });
    },
    onError: (e) => void toast.error(e.message),
  });
  const creating = create.isPending && create.variables === customer?.id;
  const s = summary.data;
  const text = locale !== "vi" && s?.summary_en ? s.summary_en : s?.summary;
  // Có tin mới hơn tin cuối đã tóm tắt → bản tóm tắt đã cũ.
  const latestAt = [data, ...(others.data ?? []).map((c) => c.messages)].map((m) => m?.at(-1)?.at ?? "").sort().at(-1);
  const stale = !!(s && latestAt && (!s.last_message_at || Date.parse(latestAt) > Date.parse(s.last_message_at)));

  return <Modal open={!!customer} onCancel={onClose} footer={null} width={1080}
    title={<div className="flex items-center gap-3 pe-8">
      <div className="min-w-0 flex-1 truncate">{t("messagesTitle", { name: customer?.full_name ?? "" })}</div>
      {openLink && <Button size="small" type="link" href={openLink} target="_blank" rel="noreferrer"
        icon={<ExternalLink className="size-3.5" />} iconPlacement="end">{t("openSmax")}</Button>}
    </div>}>
    <div className="-mx-6 grid md:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        {(!!others.data?.length || others.error || (locale === "vi" && texts.length > 0)) &&
          <div className="flex flex-wrap items-center gap-2 px-4 pb-2">
            {!!others.data?.length && <FilterTabs value={other?.link ?? ""} onChange={(v) => change({ link: v })} ariaLabel={t("chatChannel")}
              items={[{ value: "", label: waNumber(customer?.thread_link) ?? "IG" },
                ...others.data.map((c) => ({ value: c.link, label: c.channel }))]} />}
            {others.error && <Alert type="warning" showIcon title={others.error.message} />}
            {locale === "vi" && texts.length > 0 && <Button className="ms-auto" icon={<Languages className="size-4" />}
              loading={vi && translation.isFetching} aria-pressed={!!translated}
              onClick={() => vi && translation.error ? void translation.refetch() : change({ vi: !vi })}>
              {t(translated ? "showOriginal" : "translateChat")}</Button>}
          </div>}
        {vi && translation.error && <div className="px-4 pb-2"><Alert type="error" showIcon title={translation.error.message} /></div>}
        {other ? <ChatBubbles key={other.link} messages={shown!} />
          : isPending ? <div className="flex h-60 items-center justify-center"><Spin /></div>
          : error ? <div className="px-6"><Alert type="error" showIcon title={error.message} /></div>
          : !shown?.length ? <Empty className="py-10" description={t("noMessages")} />
          : <ChatBubbles key="linked" messages={shown} />}
      </div>
      <aside className="flex max-h-[65vh] flex-col gap-2 overflow-y-auto border-t px-5 py-3 md:border-t-0 md:border-s">
        <div className="flex items-center gap-2 font-medium">
          <Sparkles className="size-4 text-primary" aria-hidden />{ta("title")}
          {stale && <StatusTag color="orange" label={ta("stale")} className="ms-auto" />}
        </div>
        {summary.isPending ? <div className="flex h-32 items-center justify-center"><Spin size="small" /></div>
          : summary.error ? <Alert type="error" showIcon title={summary.error.message} />
          : s && text ? <>
            <p className="text-sm whitespace-pre-wrap" lang={text === s.summary_en ? "en" : "vi"}>{text}</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {t("summaryMeta", { at: dayjs(s.created_at).format("DD/MM/YYYY HH:mm"), count: s.message_count })}
            </p>
          </>
          : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} className="my-auto py-6" description={ta(creating ? "working" : "empty")}>
            <Button type="primary" icon={<Sparkles className="size-4" />} loading={creating} disabled={data?.length === 0}
              onClick={() => create.mutate(customer!.id)}>{ta("run")}</Button>
          </Empty>}
      </aside>
    </div>
  </Modal>;
}
