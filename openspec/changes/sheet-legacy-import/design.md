# Design: sheet-legacy-import

## Quyết định đã chốt (07/12/2026, sau báo cáo `mapping-report.md`)

- **Q1 – SĐT dùng chung (~320 số):** gộp làm **1 khách**. Các tên khác ghi vào ghi chú khách: `[Sheet] Tên khác dùng SĐT này: …`.
- **Q2 – Tiền ghi tắt 10/2025–03/2026:** **không tạo thẻ**. Khách và lịch hẹn vẫn import; nguyên văn ô tiền ghi vào ghi chú lịch hẹn.
- **Q3 – ~650 khối tiền không cân:** **duyệt tay trước**.
  - Đợt 1 chỉ import các khối tự cân tiền: công nợ 0, hoặc còn nợ đúng bằng Sisa đã ghi.
  - Các khối còn lại xuất `out/review/money_to_fix.csv` để kế toán sửa, rồi import đợt 2.
- **Q4 – Dịch vụ CRM chưa có:** nhân viên đã trả lời (07/12, `staff-questions.md`) → luật trong `mapping.py`:
  - "All lips treatment" / "Lips treatment" (kể cả lỗi gõ) = 3 DV **Nano Lip + Dark Lip Treatment + Plasma** (DV đầu nhận cả giá).
  - "Hairstroke" không ghi loại: giá riêng ≤ 3 tr → **6D**, cao hơn → **9D** (không biết giá riêng → duyệt tay).
  - Retouch miễn phí = buổi đi kèm mực, không thành DV. Retouch tính tiền = mua thêm mực: ≤ 1,5 tr → **USA Ink**, cao hơn → **Korea Ink**.
  - Gold (night) / Silver (day) = **Collagen Stem Cell**, 500k / hộp. Cream / balm / silk vẫn là sản phẩm chưa có → duyệt tay.
  - Nhân viên cũ đã nghỉ: không tạo tài khoản, chỉ ghi tên vào ghi chú (đã làm).
- **Q6 – Dp / voucher:** Dp và Paid tách riêng (Paid = trả đủ hoặc phần còn lại sau cọc). Voucher chỉ là mồi (giá đã nâng sẵn):
  - thu dư **đúng bằng voucher** → voucher không trừ (`voucher_amount = 0`);
  - thu dư **đúng bằng Dp** → Paid cuối đã gồm cọc, trừ Dp khỏi Paid cuối.
- **Đợt 2:** thẻ đã nhập giữ nguyên mã (`data/imported_cards.json` lấy từ DB), được ưu tiên khi gộp trùng; thẻ mới đánh số tiếp. Đẩy bằng `push_stage.py cards` (chỉ thẻ mới) + `stage_apply.sql`.

## Nguồn dữ liệu (kết quả khảo sát 07/12/2026)

File: Google Sheet `1NmAC31l…` xuất xlsx (48 tab, 8,7 MB). ~11.180 SĐT khác nhau; trùng CRM 430; CRM có 100 khách không có trong sheet.

| Nhóm | Tab | Nội dung | Dùng |
|---|---|---|---|
| Lịch hẹn theo tháng | `JANJI TEMU 626…1226, 127, 227`, `JANJI TAMU 126…526`, `Janji tamu 1125/1225`, `Janji Temu T92025/T102025`, `Janji T12025`, `LỊCH HẸN T9APPOINTMENTS` | Dòng ngày (serial/`1/11`) làm tiêu đề nhóm; cột: KETERANGAN (tiền), Booking hari (Sales / ghi chú), Konfirmasi di klinik, Nama, No WA, Jam, Service, Sale (Telesales), Source | Khách + lịch hẹn + thẻ |
| Khách đã đến | `CS DATA`, `CS DATA 2`, `CS DATA LAMA`, `CUST ARA`, `Data HELEN T9` | KETERANGAN, ngày, Nama, WA, Service, Sale + các cột buổi làm (Sulam baru, Laser 1…4, Retouch, plasma), Notes | Khách + thẻ + buổi làm |
| Cọc | `DP CUS`, `DP ARA` | Cọc chưa đến | Chỉ đối chiếu (không import riêng) |
| Lead | `DATA`, `DATA 126…526`, `DATA BOOKING`, `CALL CUST`, `Helen T.9…` | Log nhắn tin Telesales | **Không import** (chỉ dùng điền nguồn/ads cho khách đã đặt lịch) |
| Khác | `REPORT`, `monthly report`, `MONTHLY`, `Chỉ số`, script, `TAGS DEFINITION`, `Bản sao của JANJI TEMU 926`, 2 tab trống | Báo cáo tay, kịch bản, bản sao | Bỏ (`REPORT` dùng đối chiếu tổng doanh thu ngày) |

## Quy tắc chuẩn hoá

**SĐT** — dùng đúng thuật toán `lib/phone.ts#formatPhone` / migration `20261112100000`:
- `8.1200001111E10` → số nguyên trước; bỏ `IG:`, `@`, chữ; ô có `/` hoặc xuống dòng → lấy số đầu, số sau ghi vào ghi chú.
- Khoá gộp = chuỗi số bỏ đầu `62`/`0`. Không ra số hợp lệ (chỉ có IG handle) → khách `phone = ''` + `social_name` = handle, **không gộp** (vào báo cáo để duyệt tay).

**Ngày** — serial Excel (`45658` = 01/01/2025); `d/m` không năm → năm lấy từ tên tab (`JANJI TEMU 1126` = 11/2026, `JANJI TAMU 126` = 01/2026, `Janji Temu T102025` = 10/2025); ngày ngoài tháng của tab ±45 ngày → cờ bất thường. Ngày của dòng lịch hẹn = dòng tiêu đề ngày gần nhất phía trên. Giờ `10am`, `1 pm`, `8.30 am` → `HH:MM` giờ WIB; không đọc được → 00:00 + cờ.

**Nguồn** — `WA` → `whatsapp`, `Instagram` → `instagrams`, `CS Lama`/`Facebook`/trống → lấy nguồn ở tab lead gần nhất của SĐT đó, không có → `whatsapp`.

**Giai đoạn khách mới** — có thẻ → `purchase`; có `Sudah Datang` → `show_up`; chỉ có lịch hẹn → `booked`. Khách đã có trong CRM giữ nguyên giai đoạn.

**Nhân viên** — so tên với `profiles.user_name` (không phân biệt hoa thường, bỏ khoảng trắng; bảng bí danh `nasya sale`→`Cut nasya`, `bulan`→`Bulan`…). Cột `Sale` → `staff_id` (Telesales); `Booking hari` khớp Sales → `sales_id`. Tên không khớp (Shiwe, Ida, Umi Eci, Egi, Huy…) → để trống, ghi tên vào ghi chú `"[Sheet] Telesales: Shiwe"`.

**Dịch vụ** — bảng ánh xạ `mappings.yaml` từ tên trong KETERANGAN / cột Service sang `services.id`:
`Shading Ombre`→Ombre, `Shading`→Shading, `Hairstroke 6D`→Hairstroke 6D, `Hairstroke 9D`→Hairstroke 9D, `Hairstroke 9D+Shading`→Hairstroke 9D + Shading, `Micro Hairstroke`→Micro Hairstroke, `Natural Soft Brow`, `VIP Sulam Alis`, `Nano lip(s)`→Nano Lip, `Laser`→Laser Removal (full/once theo chữ), `Stem Cell Serum`, `USA/Korea ink`→ink tương ứng, `Plasma`→Lip Spray Removal… Tên chưa có trong bảng → báo cáo, bổ sung bảng rồi chạy lại (không tự đoán).

## Bóc KETERANGAN → thẻ

Mỗi khối bắt đầu bằng `Service :` là 1 thẻ. Các dòng nhận diện (không phân biệt hoa thường, `Rp.`/`Rp`/`RP`, dấu `.`/`,`/khoảng trắng nghìn):

| Dòng | Vào |
|---|---|
| `Service : A + B (Free Laser) + USA ink` | danh sách dịch vụ (tách `+`, `&`, `,`); `(Free …)` → dòng giá 0 |
| `Tên DV : Rp X` (giá con) | giá từng dòng dịch vụ |
| `Price : Rp X` | tổng giá; không có giá con → dòng đầu nhận cả, các dòng sau 0 |
| `Voucher : Rp X` | `treatment_cards.voucher_amount` |
| `Dp : Rp X (dd/mm)` | `deposit_used` |
| `Paid : Rp X (dd/mm)` (nhiều dòng) | mỗi dòng 1 `treatment_card_payments` (ngày trong ngoặc; thiếu → ngày dòng lịch hẹn) |
| `TRANSFER` / `QRIS` / `Debit` | `method` bank / card; mặc định `cash` |
| `Sisa : …`, `Notes : …`, còn lại | không tính tiền; nối vào `treatment_cards.note` (giữ nguyên văn bản gốc) |

Ngày thẻ (`created_at`) = ngày thanh toán đầu tiên, không có → ngày dòng. Kiểm tra: Paid + Dp > Price − Voucher → cờ `overpaid` (không import thẻ đó, vào báo cáo). Ô chỉ ghi tắt (`6,5 juta`, `LUNAS`, `full`) → không có Price → thẻ **không** tạo, ghi vào báo cáo.

## Gộp trùng

1. **Khách:** theo khoá SĐT. Tên lấy bản dài nhất đã bỏ `~`, khoảng trắng; tên khác nhau giữ trong ghi chú.
2. **Thẻ:** khoá = SĐT + Price + ngày Paid đầu (± 3 ngày). Thứ tự ưu tiên: tab JANJI theo tháng > CS DATA 2 > CS DATA > CS DATA LAMA / CUST ARA > `Bản sao…` (bỏ).
2b. **Nâng cấp / chép lại:** cùng khách, ô sau ghi lại mọi lần thu (số tiền + ngày) của ô trước → thẻ trước bị thay bằng thẻ sau (ghi chú "Nâng cấp từ…"); chỉ trùng một phần → duyệt tay. Paid trả góp ở các tháng trước ngày dòng là bình thường.
3. **Với CRM:** khách có thẻ CRM (không phải sheet) tạo trong ± 3 ngày quanh ngày giao dịch sheet và cùng nhóm dịch vụ → bỏ giao dịch sheet, ghi báo cáo "đã có trên CRM".
4. **Lịch hẹn:** khoá = SĐT + ngày. Trùng lịch hẹn CRM cùng ngày → bỏ bản sheet.

## Lưu trữ

Migration `20261207100000_sheet_legacy_import.sql`:
- `sheet_ref text` + unique index (where not null) trên `customers`, `treatment_cards`, `clinic_appointments` — null = dữ liệu CRM; có giá trị = `"<tab>!<dòng>"`. Vừa là cờ nguồn, vừa là khoá chạy lại (`on conflict (sheet_ref) do nothing`), vừa để hoàn tác.
- `customers.sheet_sessions jsonb not null default '[]'` — `[{kind, n, date?, note, tab}]` lịch sử buổi làm, chỉ xem.
- Thẻ sheet: `code = 'SH' || số`; `created_by = null` (→ không có người bán → không tính hoa hồng Sales). Guard `sheet_card_readonly`: thẻ có `sheet_ref` từ chối thêm / sửa DV, thanh toán, hoàn, tạo tour.
- **Lô import chạy với `set local session_replication_role = replica`** → không chạy trigger thông báo / log / audit / guard (kể cả `sheet_card_readonly`, `payment_over_due`, FK). Vì vậy `build.py` tự kiểm toàn bộ (FK, khoá duy nhất, CHECK, tổng tiền) trước khi sinh SQL, và mỗi lô có khối kiểm "mồ côi" ở cuối.
- **Dp của sheet → 1 dòng `treatment_card_payments` (note `Sheet: Dp`, ngày cọc), `deposit_used = 0`.** Lý do: CRM coi `customers.deposit_amount` là nguồn cọc duy nhất, thẻ ghi `deposit_used` sẽ làm lệch "cọc còn lại" và trigger chặn sửa cọc. Tổng Đã thu không đổi.
- Khách CRM đã có: chỉ ghi `sheet_sessions` + 1 ghi chú `by = 'Sheet'` (không đổi giai đoạn / người phụ trách); lịch hẹn và thẻ sheet vẫn gắn vào khách đó.
- `journey_due_source` (CSKH) và `referral_collected` bỏ thẻ sheet; báo cáo bỏ tiền thẻ sheet khỏi hoa hồng Sales.

## Cách đẩy

1. Script chạy trên máy → `out/customers.csv`, `cards.json`, `appointments.csv`, `review.xlsx` (mọi cờ bất thường + số liệu tổng theo tháng so với tab REPORT).
2. Người dùng duyệt `review.xlsx`, sửa `mappings.yaml` / chấp nhận → chạy lại.
3. `build_sql.py` sinh các file `out/sql/NNN_*.sql` (≤ 1 MB / file, mỗi file 1 transaction) — chạy tuần tự trong Supabase SQL Editor (hoặc qua MCP sau khi người dùng đồng ý). Không dùng secret key ở client.
4. Hoàn tác cả lô: `delete … where sheet_ref is not null` theo thứ tự payments → items → cards → appointments → customers (chỉ khách do sheet tạo).

## App

- `lib/cards.ts` roadmap, `lib/care.ts`, `journey_due_source`: bỏ thẻ có `sheet_ref`.
- Drawer thẻ + bảng `/cards`: tag "Từ sheet", ẩn nút thu tiền / hoàn / thêm DV / tạo tour; hiện ghi chú gốc.
- Báo cáo doanh thu: có thẻ sheet (đúng mong muốn "doanh thu chung một chỗ"); thêm bộ lọc Nguồn: Tất cả / CRM / Sheet.
- Hồ sơ 360°: khối "Lịch sử buổi làm (sheet)" đọc `sheet_sessions`.

## Rủi ro

- **Doanh thu tháng 10–12/2026 tính 2 lần** nếu Sales nhập tay thẻ CRM khác ngày giao dịch sheet > 3 ngày → báo cáo đối chiếu theo khách trước khi đẩy lô tháng 10–12.
- Giá cũ khác bảng giá hiện tại (vd Hairstroke 9D 4,5 tr vs 9 tr) → giá dòng thẻ lấy giá sheet, không lấy giá dịch vụ.
- ~3.500 khách mới đổ vào trang Quản lý khách hàng / báo cáo Telesales theo `created_at` → đặt `created_at` = ngày lịch hẹn đầu tiên trong sheet, không phải ngày import.
- Thông báo realtime / audit trigger chạy cho mỗi dòng import → kiểm tra trigger thông báo trước khi đẩy; nếu có, tắt bằng cờ `app.sheet_import`.
