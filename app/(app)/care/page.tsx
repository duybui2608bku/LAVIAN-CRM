import { redirect } from "next/navigation";

/** Menu "Chăm sóc khách hàng" chưa có trang tổng — mở mục con đầu tiên. */
export default function CarePage() {
  redirect("/care/cards");
}
