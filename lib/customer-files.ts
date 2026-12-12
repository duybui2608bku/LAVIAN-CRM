// Ảnh của khách (bucket riêng tư `customer-files`): tour = trước/sau, deposit = xác nhận cọc, payment = chuyển khoản ở thẻ.
// DB lưu đường dẫn `/api/files/<loại>/<uuid>.<ext>` → dùng thẳng làm `src`; route kiểm quyền rồi chuyển sang link tạm.
// Hàm thuần, có node --test. Không import giá trị qua "@/" (node --test không hiểu alias).
import { c360Access } from "./customer-360.ts";

export const FILE_KINDS = ["tour", "deposit", "payment"] as const;
export type FileKind = (typeof FILE_KINDS)[number];

export const CUSTOMER_FILES_BUCKET = "customer-files";
/** MIME → đuôi file (khớp `sniffImageType` và allowed_mime_types của bucket). */
export const FILE_EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/heic": "heic", "image/avif": "avif",
};

const FILE_URL = /^\/api\/files\/(tour|deposit|payment)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(?:jpg|png|webp|gif|heic|avif))$/;
// Ảnh cũ trên CDN công khai. Bỏ dòng này sau khi chạy xong scripts/migrate-customer-photos.mjs --run.
const OLD_CDN = /^https:\/\/i\.ibytecdn\.org\/\S+$/;

/** `/api/files/tour/x.jpg` → { kind, path trong bucket }; không đúng dạng → null. */
export function parseFileUrl(url: string): { kind: FileKind; path: string } | null {
  const m = FILE_URL.exec(url);
  return m ? { kind: m[1] as FileKind, path: `${m[1]}/${m[2]}` } : null;
}

/** Giá trị được phép lưu vào cột ảnh loại `kind` — chặn link ngoài. */
export const isCustomerFile = (kind: FileKind) => (url: string) =>
  parseFileUrl(url)?.kind === kind || (url.length <= 1000 && OLD_CDN.test(url));

type Viewer = { status: string; role: string; department: string | null; permissions: readonly string[] } | null;

/**
 * Ai xem được loại ảnh nào — khớp nơi ảnh đang hiện: tour = trang Tour + ảnh ở hồ sơ 360°; deposit = danh sách
 * khách / lịch hẹn / thẻ; payment = thẻ. Master không xem được ảnh tiền. Tên file là uuid nên không dò được file lẻ.
 */
export function canViewFile(kind: FileKind, p: Viewer): boolean {
  if (p?.status !== "active") return false;
  const { photos, finance } = c360Access(p);
  const any = (...keys: string[]) => keys.some((k) => p.permissions.includes(k));
  if (kind === "tour") return photos || any("tour.view");
  if (kind === "payment") return finance || any("cards.view", "cards.edit");
  return finance || any("customers.view", "appointments.view", "cards.view");
}
