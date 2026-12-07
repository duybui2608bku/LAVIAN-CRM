import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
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
