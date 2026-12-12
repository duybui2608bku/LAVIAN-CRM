import "server-only";

import { randomUUID } from "node:crypto";

import { CUSTOMER_FILES_BUCKET, FILE_EXT, parseFileUrl, type FileKind } from "@/lib/customer-files";
import { createAdminClient } from "@/lib/supabase/admin";

// Bucket không có policy cho người dùng → luôn dùng client quyền server. Nơi gọi PHẢI kiểm quyền trước.

/** Link tạm đủ để trình duyệt tải ảnh; hết hạn thì mở lại đường dẫn /api/files để lấy link mới. */
export const FILE_LINK_TTL = 300;

/** Lưu 1 ảnh (MIME đã nhận dạng từ nội dung file) → đường dẫn để ghi vào DB. */
export async function saveCustomerFile(kind: FileKind, blob: Blob): Promise<string> {
  const path = `${kind}/${randomUUID()}.${FILE_EXT[blob.type]}`;
  const { error } = await createAdminClient().storage.from(CUSTOMER_FILES_BUCKET).upload(path, blob, { contentType: blob.type });
  if (error) throw error;
  return `/api/files/${path}`;
}

/** Link tạm của ảnh; không có file → null. Ảnh CDN cũ trả nguyên URL. */
export async function signCustomerFile(url: string): Promise<string | null> {
  const file = parseFileUrl(url);
  if (!file) return url;
  const { data } = await createAdminClient().storage.from(CUSTOMER_FILES_BUCKET).createSignedUrl(file.path, FILE_LINK_TTL);
  return data?.signedUrl ?? null;
}
