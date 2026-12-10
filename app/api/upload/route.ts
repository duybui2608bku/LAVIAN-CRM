import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { sniffImageType } from "@/lib/image-type";
import { uploadToCdn } from "@/lib/upload";
import { verifyUploadToken } from "@/lib/upload-token";
import { te } from "@/lib/errors/translate";

// Proxy upload ảnh sang CDN (lib/upload.ts). proxy.ts không chạy cho /api → tự kiểm ở đây:
// - Người gọi: user đang hoạt động, HOẶC token lead-form (khách chưa đăng nhập, trang /lead-form cấp, hạn 24h).
// - File: nhận dạng bằng magic bytes (không tin `file.type`), ≤ 10MB (khớp client); server CDN dạng server_N.
// ponytail: chưa giới hạn tần suất — thêm rate limit nếu bị spam upload.
const MAX_BYTES = 10 * 1024 * 1024;

const meta = () => ({ timestamp: new Date().toISOString() });

async function allowed(token: FormDataEntryValue | null) {
  if (typeof token === "string" && token && verifyUploadToken(token, process.env.SUPABASE_SECRET_KEY!)) return true;
  return (await getCurrentProfile())?.status === "active";
}

export async function POST(request: Request) {
  const fail = (message: string, status: number) =>
    NextResponse.json(
      { success: false, error: { message }, meta: { ...meta(), path: "/api/upload" } },
      { status },
    );

  const form = await request.formData();
  if (!(await allowed(form.get("token")))) return fail(await te("sessionExpired"), 401);
  const file = form.get("file");
  if (!(file instanceof File)) return fail(await te("imageRequired"), 400);
  if (file.size > MAX_BYTES) return fail(await te("imageTooLarge10"), 413);
  const type = sniffImageType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!type) return fail(await te("imageRequired"), 400);
  const server = form.get("server");

  try {
    const blob = new Blob([file], { type }); // gửi đúng MIME thật, không theo khai báo của client
    const url = await uploadToCdn(blob, file.name, typeof server === "string" && /^server_\d+$/.test(server) ? server : undefined);
    return NextResponse.json({ success: true, data: { url }, meta: meta() });
  } catch (e) {
    return fail(normalizeError(e).message, 502);
  }
}
