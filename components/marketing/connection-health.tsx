"use client";

import { useTransition } from "react";
import { Alert, Button } from "antd";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { getAdsHealth, resendMetaEvents } from "@/app/(app)/marketing/actions";
import { toast } from "@/lib/toast";

/** Quản trị viên: token dịch vụ ngoài sắp hết hạn + sự kiện Meta chưa gửi được. Không có gì → không hiện. */
export function ConnectionHealth() {
  const t = useTranslations("marketing.health");
  const qc = useQueryClient();
  const [pending, start] = useTransition();
  const { data } = useQuery({ queryKey: ["ads-health"], queryFn: () => getAdsHealth() });
  const resend = () =>
    start(async () => {
      const res = await resendMetaEvents();
      if (res.error) toast.error(res.error);
      else if (res.left) toast.error(t("resent", { sent: res.sent ?? 0, left: res.left }));
      else toast.success(t("resent", { sent: res.sent ?? 0, left: 0 }));
      await qc.invalidateQueries({ queryKey: ["ads-health"] });
    });

  if (!data) return null;
  return (
    <>
      {data.error ? <Alert type="error" showIcon title={data.error} /> : null}
      {data.tokens.length ? (
        <Alert
          type="warning"
          showIcon
          title={data.tokens.map((k) => (
            <div key={k.env}>{t(k.days < 0 ? "expired" : "expiring", { name: k.name, env: k.env, days: k.days })}</div>
          ))}
        />
      ) : null}
      {data.unsent ? (
        <Alert
          type="warning"
          showIcon
          title={t("unsent", { n: data.unsent })}
          description={data.lastError ? t("lastError", { error: data.lastError }) : undefined}
          action={<Button size="small" loading={pending} onClick={resend}>{t("resend")}</Button>}
        />
      ) : null}
    </>
  );
}
