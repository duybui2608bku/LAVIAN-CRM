import { redirect } from "next/navigation";

/** Đến hạn liệu trình đã chuyển sang menu Chăm sóc khách hàng (openspec customer-care-cards) — giữ link / thông báo cũ. */
export default function JourneyPage() {
  redirect("/care/cards");
}
