"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Modal, Typography } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";
import { Copy, Download, TicketPercent } from "lucide-react";

import logo from "@/app/assets/logo.png";
import { toast } from "@/lib/toast";
import { drawVoucher } from "@/lib/voucher-image";

/** Thẻ e-voucher (ảnh PNG) + Copy image / Copy code. Ảnh là `<img>` nên chuột phải "Copy image" cũng được. */
export function VoucherCard({ code }: { code: string }) {
  const t = useTranslations("leadForm");
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [src, setSrc] = useState("");

  useEffect(() => {
    let alive = true;
    const c = document.createElement("canvas");
    void drawVoucher(c, code, dayjs(), logo.src).then(() => {
      if (!alive) return;
      canvas.current = c;
      setSrc(c.toDataURL("image/png"));
    });
    return () => { alive = false; };
  }, [code]);

  const download = () => {
    const a = document.createElement("a");
    a.href = src;
    a.download = `voucher-${code}.png`;
    a.click();
  };

  const copyImage = async () => {
    const c = canvas.current;
    if (!c) return;
    try {
      // Truyền Promise vào ClipboardItem: Safari cần gọi write() ngay trong lượt bấm.
      const blob = new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast.success(t("voucherCopied"));
    } catch {
      // Khung SMAX không cho ghi clipboard → tải ảnh về để đính kèm.
      download();
      toast.info(t("voucherDownloaded"));
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="aspect-[360/500] w-full max-w-[320px] overflow-hidden rounded-xl bg-[#f3eefa]">
        {src && (
          // eslint-disable-next-line @next/next/no-img-element -- ảnh data URL vẽ từ canvas
          <img src={src} alt={t("voucherAlt", { code })} className="block size-full" draggable />
        )}
      </div>
      <div className="flex w-full max-w-[320px] gap-2">
        <Button type="primary" className="flex-1" icon={<Copy className="size-4" />} disabled={!src} onClick={() => void copyImage()}>
          {t("voucherCopyImage")}
        </Button>
        <Button aria-label={t("voucherDownload")} icon={<Download className="size-4" />} disabled={!src} onClick={download} />
      </div>
      <Typography.Text type="secondary" className="text-xs">
        {t("voucherCode")}: <Typography.Text copyable={{ text: code }} strong className="font-mono">{code}</Typography.Text>
      </Typography.Text>
    </div>
  );
}

/**
 * Nút voucher ở lead-form: chưa có mã → "Generate voucher" (gọi `generate`, mở thẻ);
 * có mã hôm nay → "Voucher LVxxxxxx" mở lại thẻ.
 */
export function VoucherButton({ code, generate, className }: {
  code: string | null;
  /** Sinh mã (server) — trả mã hoặc null khi lỗi (đã toast). */
  generate: () => Promise<string | null>;
  className?: string;
}) {
  const t = useTranslations("leadForm");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const onClick = async () => {
    if (code) return setOpen(true);
    setLoading(true);
    const next = await generate().finally(() => setLoading(false));
    if (next) setOpen(true);
  };

  return (
    <>
      <Button block type="dashed" className={className} loading={loading} icon={<TicketPercent className="size-4" />} onClick={() => void onClick()}>
        {code ? <>{t("voucher")} <span className="font-mono font-semibold">{code}</span></> : t("voucherGenerate")}
      </Button>
      <Modal open={open && !!code} onCancel={() => setOpen(false)} footer={null} width={380} centered title={t("voucherTitle")} destroyOnHidden>
        {code && <VoucherCard code={code} />}
      </Modal>
    </>
  );
}
