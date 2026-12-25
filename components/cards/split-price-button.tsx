"use client";

import { useState, useTransition } from "react";
import { Button, Modal, Select } from "antd";
import { Split, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { splitCardPrices } from "@/app/(app)/cards/actions";
import { MoneyInput } from "@/components/common/money-input";
import { useServiceGroups } from "@/components/common/service-groups";
import { runAction } from "@/components/tour/tour-drawer";
import { groupTaken, splitPrices } from "@/lib/cards";
import { formatRupiah } from "@/lib/currency";
import type { TreatmentCard } from "@/types/card";
import type { Service } from "@/types/service";
import type { Tour } from "@/types/tour";

type Props = { card: TreatmentCard; services: Service[]; tours: Tour[] };

/** Chia lại giá cả thẻ trong 1 lần lưu: gói bán chung 1 giá bị nhập hết vào 1 dòng, thiếu dòng còn lại. Chỉ kiểm tổng cuối. */
export function SplitPriceButton(props: Props) {
  const t = useTranslations("cards");
  const [open, setOpen] = useState(false);
  const blocked = props.card.refund_requested_at ? t("error.refundPending") : undefined;
  return <>
    <span title={blocked}>
      <Button size="small" disabled={!!blocked} icon={<Split className="size-4" />} onClick={() => setOpen(true)}>{t("splitPrice")}</Button>
    </span>
    {open ? <SplitPriceModal {...props} onClose={() => setOpen(false)} /> : null}
  </>;
}

function SplitPriceModal({ card, services, tours, onClose }: Props & { onClose: () => void }) {
  const t = useTranslations("cards");
  const groups = useServiceGroups();
  const [prices, setPrices] = useState<Record<string, number | null>>({}); // dòng có sẵn đã sửa
  const [added, setAdded] = useState<{ service_id: string; price: number | null }[]>([]);
  const [pending, start] = useTransition();

  const items = card.items.filter((i) => !i.refunded_at);
  const serviceOf = (id: string) => services.find((s) => s.id === id);
  const changed = items.flatMap((i) => (i.id in prices && prices[i.id] !== i.price ? [{ id: i.id, price: prices[i.id] }] : []));
  const empty = [...changed, ...added].some((l) => l.price == null);
  const { before, next, error } = splitPrices(card, changed, added);

  const taken = [...items, ...added].flatMap((l) => serviceOf(l.service_id) ?? []);
  const free = services.filter((s) => s.is_active && !taken.includes(s) && !groupTaken(s, taken));
  const options = groups.groups.map((g) => ({ label: g.name, options: free.filter((s) => s.group_id === g.id).map((s) => ({ value: s.id, label: s.name })) }))
    .filter((g) => g.options.length);

  const submit = () => start(async () => {
    const input = { prices: changed.map((l) => ({ ...l, price: l.price ?? 0 })), added: added.map((l) => ({ ...l, price: l.price ?? 0 })) };
    if (await runAction(splitCardPrices(card.id, input), t("saved"), t("saveError"))) onClose();
  });

  const row = "grid grid-cols-[minmax(0,1fr)_9rem_2rem] items-center gap-2";
  const name = (id: string) => <div className="min-w-0 text-sm">
    <div className="font-medium">{serviceOf(id)?.name ?? "—"}</div>
    <div className="text-xs text-muted-foreground">{groups.name(serviceOf(id)?.group_id ?? "")}</div>
  </div>;

  return <Modal open centered width={520} title={t("splitPrice")} onCancel={onClose} okText={t("save")} cancelText={t("back")} onOk={submit}
    okButtonProps={{ loading: pending, disabled: (!changed.length && !added.length) || empty || !!error }} cancelButtonProps={{ disabled: pending }}>
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {items.map((i) => {
          const claimed = tours.some((x) => x.card_item_id === i.id && (x.technician_id || x.confirmed_at));
          return <li key={i.id} className={row}>
            {name(i.service_id)}
            {claimed ? <span className="text-right text-sm text-muted-foreground tabular-nums" title={t("error.itemClaimed")}>{formatRupiah(i.price)}</span>
              : <MoneyInput value={i.id in prices ? prices[i.id] : i.price} ariaLabel={`${t("colPrice")} · ${serviceOf(i.service_id)?.name ?? ""}`}
                onChange={(v) => setPrices((p) => ({ ...p, [i.id]: v }))} />}
          </li>;
        })}
        {added.map((l) => <li key={l.service_id} className={row}>
          {name(l.service_id)}
          <MoneyInput value={l.price} ariaLabel={`${t("colPrice")} · ${serviceOf(l.service_id)?.name ?? ""}`}
            onChange={(v) => setAdded((ls) => ls.map((x) => (x.service_id === l.service_id ? { ...x, price: v } : x)))} />
          <Button type="text" size="small" aria-label={t("removeLine")} icon={<X className="size-4" />} disabled={pending}
            onClick={() => setAdded((ls) => ls.filter((x) => x.service_id !== l.service_id))} />
        </li>)}
      </ul>
      {/* Giá điền sẵn = phần tổng đang thiếu so với trước khi sửa. */}
      <Select value={null} options={options} disabled={pending} placeholder={t("addService")} aria-label={t("addService")} showSearch={{ optionFilterProp: "label" }}
        onChange={(id: string | null) => { if (id) setAdded((ls) => [...ls, { service_id: id, price: Math.max(before.value - next.value, 0) }]); }} />
      <div className="flex flex-col gap-1">
        <dl className="grid grid-cols-[1fr_auto] gap-y-1 rounded-lg bg-muted/50 px-3 py-2.5 text-sm tabular-nums">
          <dt className="text-muted-foreground">{t("currentValue")}</dt><dd className="text-right">{formatRupiah(before.value)}</dd>
          <dt className="font-medium">{t("valueAfter")}</dt><dd className="text-right font-medium">{formatRupiah(next.value)}</dd>
          <dt className="text-muted-foreground">{t("collected")}</dt><dd className="text-right">{formatRupiah(next.collected)}</dd>
          <dt className="font-medium">{t(next.due < 0 ? "refundOwed" : "due")}</dt><dd className="text-right font-medium">{formatRupiah(Math.abs(next.due))}</dd>
        </dl>
        {error ? <span role="alert" className="text-xs text-destructive">{t(`error.${error}`)}</span> : null}
      </div>
    </div>
  </Modal>;
}
