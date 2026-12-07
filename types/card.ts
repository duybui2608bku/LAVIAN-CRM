import type { CardPaymentMethod } from "@/lib/cards";

/** Dòng dịch vụ trong thẻ — bảng `treatment_card_items`. Giá bán là snapshot lúc bán (IDR). */
export interface CardItem {
  id: string;
  card_id: string;
  service_id: string;
  price: number;
  sessions: number; // số buổi của liệu trình
  refunded_at: string | null;
  refund_amount: number | null;
  refund_note: string;
  /** Bán thêm vào thẻ đã có sẵn (upsale) — false khi bán lúc tạo thẻ. */
  is_upsale: boolean;
  /** Người thêm DV (với DV upsale = người bán thêm). */
  created_by: string | null;
  /** Sales chia tour khi Master bán thêm (chỉ DV upsale) — null = không chia. */
  shared_sales_id: string | null;
  created_at: string;
  /** Nhóm DV + có tạo tour không (mực / phí Master = false) — join `services`. */
  service: { group_id: string; tourable: boolean } | null;
}

/** 1 lần thu tiền — bảng `treatment_card_payments`. amount âm = hoàn tiền khách. */
export interface CardPayment {
  id: string;
  card_id: string;
  amount: number;
  method: CardPaymentMethod;
  paid_at: string;
  note: string;
  images: string[]; // ảnh bill / chuyển khoản
  created_by: string | null;
}

/** Thẻ liệu trình — bảng `treatment_cards` (mã = DV chính + số: ALIS0013, BIBIR0014). */
export interface TreatmentCard {
  id: string;
  code: string;
  customer_id: string;
  appointment_id: string | null; // lịch hẹn bán thẻ (Sales Management)
  deposit_used: number; // cọc của khách trừ vào thẻ
  /** Voucher lead-form đã áp dụng (giảm giá thẻ) — null / 0 khi không dùng. */
  voucher_code: string | null;
  voucher_amount: number;
  note: string;
  cancelled_at: string | null;
  /** Hoàn cả thẻ: thẻ khoá, Giá trị = Đã thu sau hoàn (cardMoney). */
  refunded_at: string | null;
  refund_amount: number | null;
  refund_method: CardPaymentMethod | null;
  refund_note: string;
  refunded_by: string | null;
  /** Yêu cầu hoàn chờ admin duyệt (Sales gửi): chờ duyệt = có refund_requested_at, thẻ chưa hoàn / huỷ. */
  refund_requested_at: string | null;
  refund_requested_by: string | null;
  refund_request_amount: number | null;
  refund_request_method: CardPaymentMethod | null;
  refund_request_note: string;
  created_by: string | null;
  created_at: string;
  /** Thẻ import từ Google Sheet cũ ("<tab>!<dòng>#<khối>") — chỉ xem; null = bán trên CRM. */
  sheet_ref: string | null;
  items: CardItem[];
  payments: CardPayment[];
  customer: { full_name: string; phone: string; address_detail: string | null } | null;
}

export const CARD_FIELDS = "id,code,customer_id,appointment_id,deposit_used,voucher_code,voucher_amount,note,cancelled_at,refunded_at,refund_amount,refund_method,refund_note,refunded_by,"
  + "refund_requested_at,refund_requested_by,refund_request_amount,refund_request_method,refund_request_note,created_by,created_at,sheet_ref,"
  + "items:treatment_card_items(id,card_id,service_id,price,sessions,refunded_at,refund_amount,refund_note,is_upsale,created_by,shared_sales_id,created_at,service:services(group_id,tourable)),"
  + "payments:treatment_card_payments(id,card_id,amount,method,paid_at,note,images,created_by),"
  + "customer:customers(full_name,phone,address_detail)";
