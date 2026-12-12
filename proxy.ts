import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { effectivePermissions, moduleOfPath } from "@/lib/permissions";

// Next.js 16 renamed Middleware -> Proxy (see node_modules/next/dist/docs proxy guide).
// Cổng xác thực: refresh session + chặn chưa-đăng-nhập / banned / route admin.

// Trang auth: đã đăng nhập thì đá về trang chủ.
const AUTH_PAGES = ["/login", "/banned"];
// Route công khai (không cần đăng nhập) — /lead-form nhúng iframe SMAX,
// người đã đăng nhập vẫn mở được (không redirect như trang auth).
const PUBLIC_PATHS = [...AUTH_PAGES, "/lead-form"];
// Route chỉ admin (không nằm trong cây phân quyền).
// /leave/approvals: admin + Leader Telesales — trang tự chặn (canReviewLeave).
const ADMIN_PATHS = ["/users", "/vouchers"];

// Trang báo lỗi tối giản khi không đọc được hồ sơ (chưa vào tới app nên không dùng được giao diện / bản dịch của app).
const UNAVAILABLE_HTML = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>LAVIAN CRM</title>
<body style="font-family:system-ui;display:grid;place-content:center;min-height:90vh;text-align:center;gap:12px;padding:16px">
<p>Hệ thống đang bận, chưa đọc được dữ liệu.<br>The system is busy. Please try again.<br>Sistem sedang sibuk. Silakan coba lagi.</p>
<a href="">Thử lại · Retry · Coba lagi</a></body>`;

export async function proxy(request: NextRequest) {
  // /lead-form: ngôn ngữ theo ?lang=en|vi|id (mặc định tiếng Anh). Iframe SMAX khác site nên
  // không dựa cookie: chỉ override cookie trên request (SSR đọc theo đó), không ghi cookie thật —
  // không ảnh hưởng ngôn ngữ người dùng đã chọn ở CRM.
  if (request.nextUrl.pathname.startsWith("/lead-form")) {
    const lang = request.nextUrl.searchParams.get("lang");
    request.cookies.set(LOCALE_COOKIE, isLocale(lang) ? lang : "en");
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

  // Đã đăng nhập → lấy role + status + quyền bộ phận trong 1 query.
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, status, access:department_permissions(permissions)")
    .eq("id", userId)
    .maybeSingle<{ role: string; status: string; access: { permissions: string[] } | null }>();

  // DB lỗi: chưa biết quyền → không cho vào, nhưng cũng không đá về trang khác như thể bị khoá / hết quyền.
  if (error) {
    console.error("[proxy] Đọc hồ sơ lỗi:", error.message);
    return isPublic ? response : new NextResponse(UNAVAILABLE_HTML, {
      status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "5" },
    });
  }

  // Bị khoá → ép về /banned.
  if (profile?.status === "banned") {
    return path === "/banned" ? response : redirectTo("/banned");
  }

  // Active mà vào lại trang login/banned → về trang chủ.
  if (AUTH_PAGES.some((p) => path === p || path.startsWith(p + "/"))) {
    return redirectTo("/");
  }

  // Route public còn lại (vd /lead-form): ai cũng xem được, không gác gì thêm.
  if (isPublic) {
    return response;
  }

  // Admin vào mọi route. Còn lại: route module cần quyền "<module>.view", route admin bị chặn;
  // về "/" (trang chủ tự chuyển tới menu đầu tiên được phép).
  if (profile?.role !== "admin") {
    const permissions = effectivePermissions(profile?.role, profile?.access?.permissions);
    const mod = moduleOfPath(path);
    const denied =
      ADMIN_PATHS.some((p) => path === p || path.startsWith(p + "/")) ||
      (mod !== null && !permissions.some((p) => p === `${mod}.view`));
    if (denied) return redirectTo("/");
  }

  return response;
}

export const config = {
  // API tự trả JSON + tự xác thực trong Route Handler; không redirect sang HTML login.
  // manifest.webmanifest: trình duyệt tải không kèm cookie → phải công khai để cài được PWA.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
