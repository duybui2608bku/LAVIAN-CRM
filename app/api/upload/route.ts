import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/auth";
import { FILE_KINDS } from "@/lib/customer-files";
import { saveCustomerFile } from "@/lib/customer-files-server";
import { normalizeError } from "@/lib/errors";
import { sniffImageType } from "@/lib/image-type";
import { uploadToCdn } from "@/lib/upload";
import { verifyUploadToken } from "@/lib/upload-token";
import { te } from "@/lib/errors/translate";

// Upload ảnh. `kind` = ảnh của khách (tour / deposit / payment) → bucket riêng tư (lib/customer-files.ts);
// không có `kind` (avatar, tài liệu, góp ý) → CDN công khai (lib/upload.ts). proxy.ts không chạy cho /api → tự kiểm ở đây:
// - Người gọi: user đang hoạt động, HOẶC token lead-form (trang /lead-form cấp, hạn 24h) — token chỉ tải được ảnh cọc.
// - File: nhận dạng bằng magic bytes (không tin `file.type`), ≤ 10MB (khớp client); server CDN dạng server_N.
// ponytail: chưa giới hạn tần suất — thêm rate limit nếu bị spam upload.
const MAX_BYTES = 10 * 1024 * 1024;

const meta = () => ({ timestamp: new Date().toISOString() });

const isLeadToken = (token: FormDataEntryValue | null) =>
  typeof token === "string" && !!token && verifyUploadToken(token, process.env.SUPABASE_SECRET_KEY!);

export async function POST(request: Request) {
  const fail = (message: string, status: number) =>
    NextResponse.json(
      { success: false, error: { message }, meta: { ...meta(), path: "/api/upload" } },
      { status },
    );

  const form = await request.formData();
  const viaLead = isLeadToken(form.get("token"));
  if (!viaLead && (await getCurrentProfile())?.status !== "active") return fail(await te("sessionExpired"), 401);
  const kind = viaLead ? "deposit" : FILE_KINDS.find((k) => k === form.get("kind"));
  const file = form.get("file");
  if (!(file instanceof File)) return fail(await te("imageRequired"), 400);
  if (file.size > MAX_BYTES) return fail(await te("imageTooLarge10"), 413);
  const type = sniffImageType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!type) return fail(await te("imageRequired"), 400);
  const server = form.get("server");

  try {
    const blob = new Blob([file], { type }); // gửi đúng MIME thật, không theo khai báo của client
    const url = kind
      ? await saveCustomerFile(kind, blob)
      : await uploadToCdn(blob, file.name, typeof server === "string" && /^server_\d+$/.test(server) ? server : undefined);
    return NextResponse.json({ success: true, data: { url }, meta: meta() });
  } catch (e) {
    return fail(normalizeError(e).message, 502);
  }
}
