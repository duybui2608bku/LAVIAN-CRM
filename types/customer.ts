// Danh mục khách hàng cố định trong code (lib/customer-options.ts).
export const ENUM_KINDS = ["stage", "source", "rating", "potential_status"] as const;
export type EnumKind = (typeof ENUM_KINDS)[number];

/** Một giá trị danh mục (stage/source/rating) — định nghĩa trong `CUSTOMER_OPTIONS`. */
export interface EnumOption {
  id: string;
  kind: EnumKind;
  value: string;
  label_vi: string;
  label_en: string | null; // không bắt buộc — UI fallback label_vi
  label_id: string | null;
  icon: string | null; // tên icon Lucide (kebab-case)
  color: string | null; // hex #rrggbb
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Một lần ghi chú của khách hàng (lưu trong cột jsonb `customers.notes`). */
export interface CustomerNote {
  id?: string; // note cũ không có
  title?: string | null; // không bắt buộc
  text: string;
  at: string; // ISO timestamp
  by?: string | null; // tên người ghi (server stamp) — note cũ không có
  by_id?: string | null; // id profile người ghi → tra tên/avatar hiện tại (note cũ không có)
}

/** Tag SMAX gắn cho khách — lưu nguyên mảng từ event `__SM_FORM_CUSTOMER`. */
export interface SmaxTag {
  id?: string;
  name: string;
  alias?: string;
  time?: string; // ISO timestamp
}

/** Hội thoại SMAX tạo ra lead — lưu từ `data.thread` của event. */
export interface SmaxThread {
  id?: string;
  tid?: string;
  message?: string;
  link?: string;
}

/** Kênh SMAX thứ hai của khách (cột `other_channel`) — vd khách IG chuyển sang WA. */
export interface OtherChannel {
  source: string; // "whatsapp" | "instagrams"
  link: string | null; // link hội thoại SMAX
  username: string | null; // username IG (nếu có)
}

/** Dữ liệu tạo/sửa khách hàng gửi lên Server Action. */
export interface CustomerInput {
  full_name: string;
  phone: string;
  social_name?: string | null;
  stage: string;
  rating?: string | null; // đánh giá khách (CUSTOMER_OPTIONS kind "rating")
  staff_id?: string | null;
  sales_id?: string | null;
  first_contact?: string | null; // "YYYY-MM-DD"
  payment_confirm_url?: string | null; // ảnh xác nhận thanh toán
  deposit_amount?: number | null; // tổng tiền cọc (IDR); không gửi = giữ nguyên
  region_code?: string | null; // mã vùng Kemendagri: "31" | "31.71"
  address_detail?: string | null; // địa chỉ chi tiết (text tự do)
  follow_up_at?: string | null; // lịch nhắc — bắt buộc khi stage Tiềm năng / Cân nhắc
  service_categories?: string[]; // nhóm dịch vụ — bắt buộc khi needsServiceGroup(stage)
  potential_status?: string | null; // chỉ gửi từ Quản lý khách hàng; không gửi = giữ nguyên
  referrer_id?: string | null; // người giới thiệu; không gửi = giữ nguyên
  source?: string; // MANUAL_SOURCES — tạo mới bắt buộc; sửa: chỉ gửi khi đổi, khách chưa có hội thoại SMAX
}

/** Khách hàng — ánh xạ bảng `public.customers`. */
export interface Customer {
  id: string;
  full_name: string;
  phone: string;
  social_name: string | null; // tên hiển thị MXH (SMAX name_original)
  /** Chỉ có ở DB / lead-form — /customers không nạp. */
  tags?: SmaxTag[];
  thread_link?: string | null; // link hội thoại SMAX (customers.thread->>link)
  /** Nguyên `data` event SMAX lúc gửi form — chỉ có ở DB, /customers không nạp. */
  smax_data?: Record<string, unknown> | null;
  /** Rút từ smax_data.customer.instagram.username lúc nạp /customers (không phải cột DB). */
  instagram_username?: string | null;
  /** Kênh thứ hai (null = chỉ 1 kênh). */
  other_channel?: OtherChannel | null;
  source: string | null;
  stage: string;
  rating: string | null; // đánh giá khách: potential | price_only | far | spam
  staff_id: string | null;
  sales_id: string | null; // nhân viên Sales phụ trách (profiles)
  /** Suy ra lúc nạp (không còn cột DB): Master của tour thật gần nhất — chỉ drawer thông tin khách có. */
  technician_id?: string | null;
  first_contact: string | null;
  deposit_amount: number | null; // tiền cọc (IDR)
  payment_confirm_url: string | null; // ảnh xác nhận thanh toán
  region_code: string | null; // mã vùng Kemendagri: tỉnh "31" | huyện/TP "31.71"
  address_detail: string | null; // địa chỉ chi tiết (text tự do)
  notes: CustomerNote[];
  /** Trang Khách tiềm năng: tình trạng (CUSTOMER_OPTIONS kind "potential_status"). */
  potential_status?: string | null;
  /** Ngày giờ liên hệ lại (ISO) — tới giờ báo Telesales. */
  follow_up_at?: string | null;
  /** Nhóm dịch vụ khách quan tâm (alis | bibir | laser). */
  service_categories?: string[];
  /** Người giới thiệu (bảng `referrers`) — hoa hồng 5% tiền thực thu thẻ (lib/referrals.ts). */
  referrer_id?: string | null;
  /** Khách nhập từ Google Sheet cũ (đợt import) — ẩn khỏi danh sách trừ khi tìm kiếm. */
  sheet_ref?: string | null;
  created_at: string;
}
