/** Người giới thiệu khách — bảng `referrers` (SĐT unique, đã formatPhone). */
export interface Referrer {
  id: string;
  full_name: string;
  phone: string;
  note: string;
  created_at: string;
}

/** 1 lần chi hoa hồng — bảng `referral_payouts` (chỉ thêm, xoá chỉ admin). */
export interface ReferralPayout {
  id: string;
  referrer_id: string;
  amount: number;
  note: string;
  paid_at: string;
  created_by: string | null;
}

/** 1 khách được giới thiệu + tiền thực thu mọi thẻ chưa huỷ — RPC `referral_collected()`. */
export interface ReferredCustomer {
  customer_id: string;
  referrer_id: string;
  full_name: string;
  phone: string;
  stage: string;
  cards: number;
  collected: number;
}

export const REFERRER_FIELDS = "id,full_name,phone,note,created_at";
export const PAYOUT_FIELDS = "id,referrer_id,amount,note,paid_at,created_by";
