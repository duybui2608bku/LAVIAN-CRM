"use client";

import { useRef, useState } from "react";
import { Image, Spin } from "antd";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useConfirm } from "@/components/common/confirm-action";
import { uploadImage } from "@/components/common/image-upload";
import type { FileKind } from "@/lib/customer-files";
import { normalizeError } from "@/lib/errors";
import { toast } from "@/lib/toast";

/** Thu nhỏ ảnh điện thoại (cạnh dài ≤ 1600px, JPEG) để tải lên nhanh. Lỗi → giữ file gốc. */
async function shrink(file: File, max = 1600): Promise<File> {
  if (file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1_500_000) { bitmap.close(); return file; }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return blob ? new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/** Thu nhỏ + tải lên các file ảnh (bỏ file không phải ảnh) → URL để lưu DB. */
export const uploadPhotos = (files: File[], kind: FileKind) =>
  Promise.all(files.filter((f) => f.type.startsWith("image/")).map(async (f) => uploadImage(await shrink(f), { kind })));

/**
 * 1 ô ảnh gọn: chưa có ảnh → ô "Chụp" / "Thêm ảnh"; có ảnh → ảnh đầu + badge "+N" (số ảnh còn lại), bấm xem cả nhóm
 * (xoá ảnh đang xem bằng nút thùng rác trong trình xem), nút nhỏ góc dưới để thêm. `capture` → mở camera sau của điện thoại;
 * không capture → chọn nhiều ảnh từ thư viện (ảnh bill…). Ảnh tải lên xong gọi `onChange` ngay.
 */
export function PhotoField({ kind, label, value, onChange, onBusyChange, capture, disabled }: {
  kind: FileKind;
  label: string;
  value: string[];
  onChange: (next: string[]) => Promise<unknown>;
  /** Đang tải ảnh lên — form có nút lưu riêng phải chờ, nếu không sẽ lưu thiếu ảnh. */
  onBusyChange?: (busy: boolean) => void;
  capture?: boolean;
  disabled?: boolean;
}) {
  const t = useTranslations("tour");
  const confirm = useConfirm();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [preview, setPreview] = useState(false);

  const onFiles = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length) return;
    setUploading(images.length);
    onBusyChange?.(true);
    try {
      const urls = await uploadPhotos(images, kind);
      await onChange([...value, ...urls]);
    } catch (error) {
      toast.error(normalizeError(error).message);
    } finally {
      setUploading(0);
      onBusyChange?.(false);
    }
  };

  const pick = () => input.current?.click();
  const remove = (url: string) => {
    setPreview(false); // đóng trình xem để hộp xác nhận không bị che
    confirm({ title: t("removePhoto"), okText: t("remove"), cancelText: t("cancel"), onOk: () => onChange(value.filter((u) => u !== url)) });
  };
  const Icon = capture ? Camera : ImagePlus;
  const tile = "relative flex size-24 items-center justify-center overflow-hidden rounded-lg border border-border";

  return <div className="flex min-w-0 flex-col gap-1.5">
    <p className="text-sm font-medium">{label}</p>
    {value.length ? <div className={tile}>
      <button type="button" aria-label={label} className="size-full" onClick={() => setPreview(true)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ảnh Storage, xem lớn bằng PreviewGroup */}
        <img src={value[0]} alt="" className="size-full object-cover" />
      </button>
      {value.length > 1 ? <span className="pointer-events-none absolute top-1 left-1 rounded-full bg-black/65 px-1.5 text-xs font-medium text-white tabular-nums">
        +{value.length - 1}</span> : null}
      {uploading ? <div className="absolute inset-0 flex items-center justify-center bg-background/60"><Spin /></div> : null}
      {disabled ? null : <button type="button" aria-label={capture ? t("takePhoto") : t("addPhoto")} disabled={uploading > 0} onClick={pick}
        className="absolute right-1 bottom-1 flex size-8 items-center justify-center rounded-full bg-black/65 text-white disabled:opacity-60">
        <Icon className="size-4" />
      </button>}
    </div> : uploading ? <div className={`${tile} bg-muted/40`}><Spin /></div>
      : <button type="button" disabled={disabled} onClick={pick}
        className={`${tile} flex-col gap-1 border-dashed bg-muted/40 text-xs text-muted-foreground enabled:hover:border-primary enabled:hover:text-primary disabled:opacity-60`}>
        <Icon className="size-6" />
        {disabled ? "—" : capture ? t("takePhoto") : t("addPhoto")}
      </button>}
    <Image.PreviewGroup items={value} preview={{
      open: preview, onOpenChange: setPreview,
      actionsRender: disabled ? undefined : (node, { current }) => <span className="flex items-center gap-3">{node}
        <button type="button" aria-label={t("removePhoto")} onClick={() => remove(value[current])}
          className="flex size-8 items-center justify-center rounded-full bg-black/40 text-white"><Trash2 className="size-4" /></button>
      </span>,
    }} />
    <input ref={input} type="file" accept="image/*" hidden multiple={!capture}
      capture={capture ? "environment" : undefined}
      onChange={(e) => { void onFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
  </div>;
}
