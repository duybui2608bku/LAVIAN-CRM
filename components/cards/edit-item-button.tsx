"use client";

import { useState, useTransition } from "react";
import { Alert, Button, Modal, Radio, Select } from "antd";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { updateCardItem } from "@/app/(app)/cards/actions";
import { MoneyInput } from "@/components/common/money-input";
import { runAction } from "@/components/tour/tour-drawer";
import { cardMoney, swappable, vnToday } from "@/lib/cards";
import { formatRupiah } from "@/lib/currency";
import type { CardItem, TreatmentCard } from "@/types/card";
import type { Service } from "@/types/service";
import type { Tour } from "@/types/tour";

type Props = {
  card: TreatmentCard; item: CardItem;
  /** DV hiện tại của dòng. */
  service: Service;
  services: Service[];
  tours: Tour[]; // tour của dòng này
};

/** Đổi dịch vụ / giá của 1 dòng thẻ sau khi bán (khách nâng cấp, nhập nhầm giá). Master đã nhận tour: chỉ nâng cấp; tour đã xác nhận: khoá. */
export function EditItemButton(props: Props) {
  const t = useTranslations("cards");
  const [open, setOpen] = useState(false);
  const blocked = props.card.refund_requested_at ? t("error.refundPending")
    : props.tours.some((x) => x.confirmed_at) ? t("error.itemConfirmed") : null;
  return <>
    <span title={blocked ?? t("editItem")}>
      <Button size="small" type="text" disabled={!!blocked} aria-label={t("editItem")} icon={<Pencil className="size-4" />} onClick={() => setOpen(true)} />
    </span>
    {open ? <EditItemModal {...props} onClose={() => setOpen(false)} /> : null}
  </>;
}

function EditItemModal({ card, item, service, services, tours, onClose }: Props & { onClose: () => void }) {
  const t = useTranslations("cards");
  const [serviceId, setServiceId] = useState(item.service_id);
  const [price, setPrice] = useState<number | null>(item.price);
  const [done, setDone] = useState<boolean | null>(null);
  const [pending, start] = useTransition();
  const swapped = serviceId !== item.service_id;
  // Tour đã tới ngày: người bán phải trả lời khách đã làm DV cũ chưa.
  const askDone = swapped && tours.some((x) => !x.planned && x.tour_date <= vnToday());
  const next = cardMoney({ ...card, items: card.items.map((i) => (i.id === item.id ? { ...i, price: price ?? 0 } : i)) });
  const below = price != null && price < item.price && next.due < 0; // khớp RPC: chỉ chặn khi giảm giá
  const same = !swapped && price === item.price;
  // Master đã nhận tour → chỉ nâng lên DV khác, giá cao hơn (khớp RPC).
  const notUpgrade = tours.some((x) => x.technician_id) && !(swapped && price != null && price > item.price);
  const submit = () => start(async () => {
    if (await runAction(updateCardItem(item.id, { service_id: serviceId, price: price ?? 0 }), t("saved"), t("saveError"))) onClose();
  });

  return <Modal open centered width={440} title={t("editItem")} onCancel={onClose} okText={t("save")} cancelText={t("back")} onOk={submit}
    okButtonProps={{ loading: pending, disabled: same || price == null || below || notUpgrade || (askDone && done !== false) }} cancelButtonProps={{ disabled: pending }}>
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">{t("colService")}
        <Select value={serviceId} onChange={(v) => { setServiceId(v); setDone(null); }} aria-label={t("colService")}
          options={services.filter((s) => s.id === item.service_id || (s.is_active && swappable(service, s))).map((s) => ({ value: s.id, label: s.name }))} />
      </label>
      <label className="flex flex-col gap-1 text-sm">{t("colPrice")}
        <MoneyInput value={price} onChange={setPrice} ariaLabel={t("colPrice")} />
        {notUpgrade && !same ? <span role="alert" className="text-xs text-destructive">{t("error.itemUpgradeOnly")}</span> : below ? <span role="alert" className="text-xs text-destructive">{t("error.valueBelowPaid")} {t("useSplitPrice", { button: t("splitPrice") })}</span> : null}
      </label>
      {askDone ? <div className="flex flex-col gap-2 text-sm">
        <span id="edit-item-done">{t("editItemDone", { name: service.name, date: dayjs(tours.filter((x) => !x.planned).map((x) => x.tour_date).sort()[0]).format("DD/MM/YYYY") })}</span>
        <Radio.Group aria-labelledby="edit-item-done" value={done} onChange={(e) => setDone(e.target.value)}
          options={[{ value: false, label: t("editItemNotDone") }, { value: true, label: t("editItemIsDone") }]} />
        {done ? <Alert type="warning" showIcon title={t("editItemDoneHint")} /> : null}
      </div> : null}
      <dl className="grid grid-cols-[1fr_auto] gap-y-1 rounded-lg bg-muted/50 px-3 py-2.5 text-sm tabular-nums">
        <dt className="text-muted-foreground">{t("value")}</dt><dd className="text-right">{formatRupiah(next.value)}</dd>
        <dt className="text-muted-foreground">{t("collected")}</dt><dd className="text-right">{formatRupiah(next.collected)}</dd>
        <dt className="font-medium">{t(next.due < 0 ? "refundOwed" : "due")}</dt><dd className="text-right font-medium">{formatRupiah(Math.abs(next.due))}</dd>
      </dl>
    </div>
  </Modal>;
}
