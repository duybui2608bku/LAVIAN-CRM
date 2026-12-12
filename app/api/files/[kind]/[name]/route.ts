import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/auth";
import { canViewFile, parseFileUrl } from "@/lib/customer-files";
import { FILE_LINK_TTL, signCustomerFile } from "@/lib/customer-files-server";

// Xem ảnh của khách (bucket riêng tư). proxy.ts không chạy cho /api → tự kiểm đăng nhập + quyền ở đây.
// Không đủ quyền cũng trả 404 như không có file: không để lộ file nào tồn tại.
export async function GET(_request: Request, { params }: { params: Promise<{ kind: string; name: string }> }) {
  const { kind, name } = await params;
  const url = `/api/files/${kind}/${name}`;
  const file = parseFileUrl(url);
  const signed = file && canViewFile(file.kind, await getCurrentProfile()) ? await signCustomerFile(url) : null;
  if (!signed) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  // Trình duyệt nhớ link ngắn hơn hạn của link → không bao giờ dùng lại link đã hết hạn.
  return NextResponse.redirect(signed, { status: 302, headers: { "Cache-Control": `private, max-age=${FILE_LINK_TTL - 60}` } });
}
