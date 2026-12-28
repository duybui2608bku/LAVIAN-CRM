import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { isLocale, LOCALE_COOKIE } from "@/i18n/config";

// Next.js 16 renamed Middleware -> Proxy (see node_modules/next/dist/docs proxy guide).
// Chỉ làm mới phiên + đưa người chưa đăng nhập về /login. KHÔNG đọc DB ở đây: Vercel chạy proxy ở vùng gần người dùng,
// xa Supabase (Sydney) → mỗi truy vấn ~440 ms cho mọi lần mở trang / server action. Khoá tài khoản + quyền: `openPage` (lib/auth.ts).

// Route công khai (không cần đăng nhập) — /lead-form nhúng iframe SMAX,
// người đã đăng nhập vẫn mở được. /banned tự đưa tài khoản đang hoạt động về trang chủ.
// /review: khách đánh giá, không có tài khoản.
const PUBLIC_PATHS = ["/login", "/banned", "/lead-form", "/review"];

/** Ngôn ngữ đầu tiên của trình duyệt mà app có bản dịch ("id-ID,id;q=0.9" → "id"). */
const browserLocale = (request: NextRequest) =>
  request.headers.get("accept-language")?.split(",").map((l) => l.trim().slice(0, 2).toLowerCase()).find(isLocale);

export async function proxy(request: NextRequest) {
  // /lead-form: ngôn ngữ theo ?lang=en|vi|id (mặc định tiếng Anh). Iframe SMAX khác site nên
  // không dựa cookie: chỉ override cookie trên request (SSR đọc theo đó), không ghi cookie thật —
  // không ảnh hưởng ngôn ngữ người dùng đã chọn ở CRM.
  // /review: cùng cách, nhưng không có ?lang= thì theo trình duyệt của khách.
  const review = request.nextUrl.pathname === "/review";
  if (review || request.nextUrl.pathname.startsWith("/lead-form")) {
    const lang = request.nextUrl.searchParams.get("lang");
    request.cookies.set(LOCALE_COOKIE, isLocale(lang) ? lang : (review && browserLocale(request)) || "en");
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims() vừa xác thực vừa kích hoạt refresh token + ghi lại cookie.
  // KHÔNG chèn code khác giữa createServerClient và getClaims().
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some(
    (p) => path === p || path.startsWith(p + "/"),
  );

  // Chuyển hướng nhưng giữ cookie session đã refresh.
  const redirectTo = (to: string) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  // Chưa đăng nhập → chỉ vào được route công khai.
  if (!userId) {
    return isPublic ? response : redirectTo("/login");
  }

  // Đã đăng nhập mà vào lại /login → về trang chủ.
  if (path === "/login" || path.startsWith("/login/")) return redirectTo("/");

  return response;
}

export const config = {
  // API tự trả JSON + tự xác thực trong Route Handler; không redirect sang HTML login.
  // manifest.webmanifest: trình duyệt tải không kèm cookie → phải công khai để cài được PWA.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
