import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/** Header bảo mật chung. CSP chỉ giới hạn trang nào được nhúng app (frame-ancestors). */
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  // Kiểm tra booking đã gộp vào Quản lý đặt lịch (21/12/2026) — giữ link cũ.
  async redirects() {
    return [{ source: "/customers/booking-check", destination: "/customers/bookings/check", permanent: false }];
  },
  async headers() {
    return [
      { source: "/(.*)", headers: SECURITY_HEADERS },
      { source: "/((?!lead-form).*)", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }] },
      // /lead-form nhúng trong SMAX: tạm chỉ báo ở Console trình duyệt, chưa chặn. Mở form thật trong SMAX không thấy
      // cảnh báo "frame-ancestors" → đổi key thành Content-Security-Policy.
      { source: "/lead-form", headers: [{ key: "Content-Security-Policy-Report-Only", value: "frame-ancestors 'self' https://smax.ai https://*.smax.ai" }] },
    ];
  },
  // Giữ trang động trong client cache 30 giây: quay lại menu vừa mở hiện ngay, không chờ server.
  // Server action có revalidatePath vẫn xoá cache → sửa xong thấy ngay; dữ liệu người khác sửa trễ ≤ 30 giây (F5 luôn mới).
  experimental: {
    staleTimes: { dynamic: 30 },
  },
  // Ẩn log của các request Socket.IO polling do extension/service worker
  // trình duyệt bắn vào (app không phát loại này). Chỉ ảnh hưởng log dev.
  logging: {
    incomingRequests: {
      ignore: [/[?&](?:EIO=|transport=polling|X_LOCAL_SECURITY_COOKIE)/],
    },
  },
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
