# Báo cáo độ chính xác ánh xạ sheet → CRM (07/12/2026)

Chạy thử bằng `scripts/sheet-import/analyze_mapping.py`. Script chỉ đọc, chưa ghi gì vào DB.
Danh sách chi tiết từng dòng (có tên, SĐT) nằm ở `scripts/sheet-import/out/review/*.csv`. Thư mục này đã chặn khỏi git.
Báo cáo này chỉ ghi con số, không ghi dữ liệu khách.

Phạm vi: 25 tab lịch hẹn và khách đã đến, tổng **13.682 dòng khách**. Tab lead không tính.

## 1. Tổng quan

| Hạng mục | Kết quả | Mức tin cậy |
|---|---|---|
| Số điện thoại | 13.415 / 13.682 dòng hợp lệ (**98,0%**). Ra **3.860 khách** | Cao |
| Ngày của dòng | 13.655 / 13.682 (**99,8%**). So với ngày "Paid (d/m)" ghi trong ô tiền: **96,4%** trùng đúng ngày | Cao |
| Giờ hẹn | Đọc được ~85% ô có ghi giờ | Trung bình (chỉ là thông tin phụ) |
| Trạng thái hẹn | 15 giá trị, **99,2%** đã ánh xạ. 2 giá trị còn lại thêm luật là đủ 100% | Cao |
| Nguồn | WA/IG rõ ràng: 38% dòng. "CS Lama" 30%, để trống 32% | **Thấp** → cần luật mặc định |
| Telesales (cột Sale) | **69%** khớp tài khoản CRM. 7 người cũ không có tài khoản | Trung bình |
| Sales (cột Booking hari) | Chỉ 39% là tên Sales. Phần còn lại là ghi chú buổi làm | Trung bình |
| Danh mục dịch vụ (cột Service) | **94,5%**. 656 dòng ghi "RETOUCH" không thuộc danh mục nào | Cao |
| Ô tiền có cấu trúc | 4.807 khối. **86,7%** tự cân tiền (Giá − Voucher − Cọc − Đã trả = 0, hoặc đúng bằng Sisa) | Cao với 86,7%, còn 13,3% cần duyệt |
| Tên dịch vụ trong ô tiền | **94,7%** lượt ánh xạ được dịch vụ CRM | Cao. Thiếu vài dịch vụ (mục 5) |
| Gộp trùng giao dịch | 4.769 khối có giá → **~2.500 giao dịch thật**. Gần một nửa là bản chép giữa các tab | Cao, nhưng cần so tên (mục 6) |
| Khách đã có trên CRM | 389 khách sẽ gộp, **3.471 khách mới** | Cao |

## 2. Số điện thoại

- Gặp 4 kiểu ghi: `812-…`, `0812-…`, `8.1200001111E10` (số bị Excel đổi sang dạng khoa học, vẫn đủ chữ số), `IG: …`. Tất cả đưa về đúng định dạng `0xxx-xxxx-xxxx` như `lib/phone.ts`.
- **267 dòng không dùng được SĐT:**
  - 139 dòng sai độ dài hoặc sai đầu số;
  - 56 dòng chỉ có tên Instagram;
  - 72 dòng để trống.
  → Tạo khách với SĐT trống, nếu có tên IG thì lưu vào `social_name`.
- 70 ô ghi 2 số: lấy số đầu, số thứ hai ghi vào ghi chú.
- **Một SĐT dùng cho nhiều người: khoảng 320 SĐT (8%).** Bạn bè hoặc người nhà đặt lịch chung một số. Ví dụ tên ghi dạng "Vany (teman Linda)", "Angel & Neira". Nếu chỉ gộp theo SĐT thì những người này **bị nhập làm một khách**. **Cần bạn chọn cách xử lý** (Q1).
- Đã so 389 khách trùng với CRM: tên khác nhau chủ yếu vì CRM lưu tên mạng xã hội, sheet lưu tên thật hoặc biệt danh. SĐT trùng nên vẫn là cùng một khách. Import **không ghi đè** tên đang có trên CRM.

## 3. Ngày

- Ngày thường nằm ở dòng tiêu đề nhóm trong tab, dạng số serial của Excel hoặc `1/11`. Năm lấy theo tên tab.
- 3 lỗi của chính sheet đã được tự sửa:
  - **JANJI TEMU 1226:** tiêu đề đầu tab ghi 01/02 (chép từ mẫu cũ) → sửa thành 01/12. Ngày "Paid (1/12)" của 40 dòng bên dưới xác nhận đúng.
  - **JANJI TAMU 126, Janji T12025:** 110 tiêu đề ghi sai năm → sửa theo năm của tab.
  - **JANJI TEMU 127 / 227:** tiêu đề chỉ ghi số ngày ("1", "2") → ghép với tháng và năm của tab.
- 29 dòng có ngày tràn sang tháng kề bên (đặt trước, cuối tháng). Giữ nguyên ngày.
- So ngày của dòng với ngày thanh toán ghi trong ô tiền:
  - **3.468 khớp đúng ngày;**
  - 60 lệch 1–3 ngày;
  - 68 lệch hơn 3 ngày (danh sách `date_vs_paid.csv`).
  → Ngày thẻ / ngày thanh toán **lấy theo ngày "Paid"**, không lấy ngày của dòng.
- 27 dòng không xác định được ngày → vào danh sách duyệt tay.

## 4. Trạng thái, nguồn, nhân viên

**Trạng thái lịch hẹn** (cột Konfirmasi / XÁC NHẬN):

| Giá trị sheet | Số dòng | → `visit_status` / `booking_confirm` |
|---|---|---|
| Sudah Datang, Đã Đến, done | 5.550 | `arrived` / confirmed. Không dùng `done` vì DB bắt buộc lịch `done` phải có Master |
| Deposit, Confirm | 1.828 | `waiting` / confirmed |
| Re schedule, rời lịch | 1.106 | `rescheduled` / confirmed |
| Cancel, fail | 102 | `cancelled` / confirmed |
| laser, retouch, consultation (ghi loại buổi, không phải trạng thái) | 630 | `waiting` / pending. Chữ gốc ghi vào ghi chú lịch hẹn |
| trống | 922 | `waiting` / pending |

**Nguồn:** `WA` → whatsapp, `Instagram` → instagrams. Với "CS Lama" (khách cũ quay lại) và ô trống: lấy nguồn ở tab lead của chính SĐT đó; không tìm thấy thì để whatsapp.

**Telesales:**
- Khớp được: Tiara, Zila, Bulan, Sabil, Ratih (Resi, Angel cũng có trong cột này).
- **Không có tài khoản CRM:** Shiwe (1.423 dòng), Ida (1.034), Egi (334), Reva, Ilma, Huy, Fityu.
- Mặc định: để trống người phụ trách và ghi tên vào ghi chú "[Sheet] Telesales: Shiwe".

**Sales:** "nasya sale" / "nasya" → Cut nasya; Resi; Angel. Các giá trị kiểu "laser 2", "retouch finish", "new may"… là ghi chú buổi làm, đưa vào ghi chú lịch hẹn.

## 5. Ô tiền (KETERANGAN) → thẻ liệu trình

**Cách đọc ô tiền.** Bộ đọc nhận được:
- các dòng `Service / Price / Voucher / Dp / Paid / Paid 1 / Paid 2 / Pelunasan / Sisa`, kể cả khi gõ sai (`Vouvher`) hoặc thiếu chữ "Rp";
- số tiền viết kiểu `2 500.000`, `100k`, `3,5 jt`;
- ngày trong ngoặc kể cả có khoảng trắng `( 24/7)`;
- khối có "Price" nhưng thiếu dòng "Service" (116 khối).

**Kết quả trên 4.807 khối:**

| Loại | Số khối | Cách xử lý đề xuất |
|---|---|---|
| Đủ tiền (Giá − Voucher − Cọc − Đã trả = 0) | **3.878 (80,7%)** | Import thẳng |
| Còn nợ, đúng bằng Sisa đã ghi | 287 (6,0%) | Import, thẻ có công nợ |
| Có giá nhưng chưa ghi thu đồng nào (khách đã đến) | 263 | **Q3** |
| Thiếu tiền, không ghi Sisa | 208 | **Q3** |
| Thu vượt giá | 133 | **Q3**. Nguyên nhân hay gặp: "Paid" đã gồm cả cọc (22 khối), voucher thực tế không trừ (37 khối) |
| Số gõ sai (`3.00.000`, `10.00.000`) | 53 | Tự suy ra số đúng từ phép cân tiền; không suy được thì duyệt tay |
| Không có giá | 38 | Không tạo thẻ |

**Ánh xạ tên dịch vụ** (đã tự sửa lỗi gõ như `hairtsroke`, `shadding`, `korean ink`…):
- **94,7%** lượt khớp đúng dịch vụ CRM;
- 352 lượt là dịch vụ **CRM chưa có**:
  - "All lips treatment" ~330 lượt;
  - "Retouch";
  - "Hairstroke" không ghi 6D hay 9D;
- vài lượt là mỹ phẩm (cream silver/gold);
- 57 lượt không nhận ra → duyệt tay.

→ **Q4.**

**Ô tiền ghi nhiều dịch vụ mà chỉ có 1 tổng giá (966 khối):**
- Tổng doanh thu vẫn đúng.
- Nhưng doanh thu **từng dịch vụ** không tách được. Đề xuất: dồn cả giá cho dịch vụ chính, các dịch vụ còn lại giá 0. Đây cũng là cách CRM đang ghi các dịch vụ "Free".

**Phương thức thanh toán:** 98,5% khối không ghi → mặc định `cash`; 48 khối `bank`, 22 khối `card`.

**Giai đoạn 10/2025 – 03/2026 không có ô tiền chuẩn:**
- Sheet chỉ ghi tắt kiểu "2,5 jt shading ombre", "3,9 9D".
- Cùng một khách, mỗi tab ghi một số khác nhau. Ví dụ JANJI TAMU ghi 2,4 jt nhưng CS DATA ghi 2,5 jt cho cùng ngày.
- Tab REPORT có doanh thu theo ngày 30/12/2025 – 13/01/2026. Tôi đã so thử vài ngày và không ngày nào khớp với tổng của tab nào. Ví dụ ngày 04/01: REPORT ghi 15,2 tr, tab CS DATA cộng ra ~17,3 tr, tab JANJI cộng ra ~19,9 tr.
- Quy mô: khoảng 450 khách, vài tỷ IDR.

→ **Q2.**

## 6. Gộp trùng

- **Khách:** theo SĐT (chờ Q1 cho trường hợp SĐT dùng chung).
- **Giao dịch:** gộp khi cùng SĐT, cùng giá, ngày lệch không quá 3 ngày, **khác tab** và **tên gần giống nhau**.
  - Đã có 47 cặp **không** gộp vì là 2 người khác nhau dùng chung số cùng ngày, ví dụ 2 người bạn cùng làm 1 dịch vụ.
  - Khi trùng, giữ bản có nhiều thông tin thanh toán nhất. Ưu tiên tab JANJI, rồi CS DATA 2, rồi CS DATA.
- **Các cặp tab chép lại nhau nhiều nhất:**

| Hai tab | Số giao dịch trùng |
|---|---|
| CS DATA 2 ↔ JANJI TEMU 826 | 336 |
| CS DATA 2 ↔ JANJI TEMU 1126 | 314 |
| CS DATA 2 ↔ JANJI TEMU 926 | 301 |
| CS DATA 2 ↔ JANJI TEMU 1026 | ~294 |
| CS DATA ↔ JANJI TEMU 726 | ~252 |
| CS DATA ↔ JANJI TEMU 626 | ~210 |

- **Với thẻ CRM:** 24 khối của tháng 12/2026 trùng khách và ngày với 10 thẻ CRM (ALIS0022–0032, BIBIR0027). Các khối này bỏ, không import.

## 7. Doanh thu sau gộp trùng (Đã trả + Cọc, chỉ tính ô tiền chuẩn)

| Tháng | Giao dịch | Doanh thu (IDR) |
|---|---|---|
| 2026-02 | 105 | 215.154.000 |
| 2026-03 | 112 | 207.200.007 |
| 2026-04 | 72 | 209.900.000 |
| 2026-05 | 72 | 231.454.000 |
| 2026-06 | 264 | 947.504.051 |
| 2026-07 | 316 | 1.323.620.000 |
| 2026-08 | 379 | 1.499.876.122 |
| 2026-09 | 336 | 1.397.367.000 |
| 2026-10 | 309 | 1.251.702.809 |
| 2026-11 | 312 | 1.080.578.175 |
| 2026-12 (đến 07/12) | 87 | 338.350.000 |

Từ 06/2026 trở đi số liệu đầy đủ. Từ 05/2026 trở về trước thiếu nhiều vì sheet ghi tắt (mục 5).
**Đề nghị bạn đối chiếu 1–2 tháng** (ví dụ 08/2026) với sổ sách hoặc báo cáo kế toán trước khi import.

## 8. Lịch sử buổi làm

1.132 khách có cột buổi làm. Các giá trị: sulam baru (1.308), laser 1–6 (~1.110), retouch (234), plasma (90), sulam bibir (43).
Cột này không ghi ngày; ngày chỉ đôi khi có trong ô Notes. → Lưu theo thứ tự buổi, kèm nguyên văn ghi chú.

## 9. Câu hỏi cần chốt

- **Q1 – SĐT dùng chung (~320 số):** gộp làm 1 khách, hay tách người thứ 2 trở đi thành khách riêng với SĐT trống và ghi chú "dùng SĐT của X"?
- **Q2 – Tiền ghi tắt 10/2025–03/2026:** tạo thẻ "ước tính" theo số ở tab JANJI, hay không tạo thẻ mà chỉ ghi chú cho khách?
- **Q3 – ~650 khối tiền không cân** (chưa thu / thiếu / vượt / số sai): import theo số tiền thực thu và chỉnh giá cho khớp, hay để duyệt tay trước?
- **Q4 – Dịch vụ CRM chưa có** (All lips treatment, Retouch, Hairstroke không rõ loại, mỹ phẩm): tạo thêm dịch vụ trên CRM (ẩn, chỉ dùng cho dữ liệu cũ), hay gộp vào dịch vụ gần nhất?
