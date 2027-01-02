# Memory Bank — LAVIAN-CRM

Nơi ghi lại thay đổi của dự án qua từng session làm việc với AI.
Mục tiêu: một session mới chỉ cần đọc file này là biết dự án đã cập nhật gì và còn việc gì dở.

## Cách dùng
- **Bắt đầu session:** đọc "Trạng thái hiện tại", spec liên quan ở `openspec/specs/`, rồi mục nhật ký mới nhất. Phiên cũ ở `memory-bank/archive/YYYY-MM.md`.
- **Kết thúc session:** thêm 1 mục mới vào đầu phần "Nhật ký session" (mới nhất ở trên cùng), cập nhật "Trạng thái hiện tại" nếu cần, và dời mục cũ nhất sang `archive/` khi quá 10 mục.

## Định dạng mỗi mục nhật ký
Tiêu đề: `### YYYY-MM-DD — <tiêu đề ngắn>` — kèm 3 gạch đầu dòng:
- **Thay đổi:** làm gì
- **File ảnh hưởng:** đường dẫn các file
- **Còn dở / ghi chú:** việc chưa xong, cần lưu ý

## Trạng thái hiện tại

**Luật nghiệp vụ** (quyền, tiền thẻ, tour, công, trạng thái lịch, số liệu báo cáo) nằm ở `openspec/specs/`, 6 file. Đọc spec trước, đừng suy từ nhật ký: nhật ký ghi cả những quyết định đã bị đổi lại. Phiên cũ và bản tổng quan dài trước đây ở `memory-bank/archive/`.

### Kỹ thuật
- **Next.js 16** App Router, `app/` ở gốc, alias `@/*`. Middleware đổi thành `proxy.ts`; `cookies()` là async; trang lỗi dùng `unstable_retry`. Đọc `node_modules/next/dist/docs/` trước khi viết.
- **Giao diện = Ant Design 6** (không còn shadcn, Radix, sonner, react-hook-form). Tailwind chỉ để bố cục. Toast ở `lib/toast.ts`. Màu chỉ lấy từ token: số liệu, nhóm cột dùng 3 màu tím / cam / hồng (`--chart-1..3`, thêm thì `chartColor`), xanh lá = tốt, đỏ = xấu; không thêm màu khác.
- **Supabase** `fghnzykhcbvkfyxqehcd` là DB thật, không có DB thử. Client chỉ dùng publishable key; secret key chỉ ở server (`lib/supabase/admin.ts`).
- **Migration** chạy tay ở SQL Editor. Trước khi chạy: `scripts/db-dump.ps1`. Sau khi chạy: `supabase/checks/money.sql`.
- **Kiểm tra:** `npm run typecheck`, `npm run lint`, `npm test`; GitHub Actions chạy cả ba ở mỗi PR (`.github/workflows/ci.yml`).
- **Triển khai:** gộp vào `main` là Vercel tự lên https://lavian-crm.vercel.app. Repo GitHub đang công khai: không đưa tên, SĐT khách hay khoá vào file.
- **Lỗi:** server action ném lỗi, `normalizeError()` đổi thành câu báo; lỗi DB và lỗi mã tự ghi log dạng `[app] CODE: …` (xem ở Vercel Logs).

### Đăng nhập và quyền
- **Trang mới trong `app/(app)` phải gọi `openPage("/đường-dẫn")`** (`lib/auth.ts`; test `lib/open-page.test.ts` bắt trang quên). `proxy.ts` chỉ kiểm phiên, không đọc DB: nó chạy ở Singapore / Hong Kong, mỗi truy vấn tới Sydney ~440 ms.
- `lib/auth.ts`: `requireActive` (chỉ cần đăng nhập), `requirePermission`, `requireAnyPermission`, `requireAdmin`. Không viết lại trong từng file action.
- Khoá quyền ở `lib/permissions.ts`; RLS gọi `(select public.has_permission('a.b', …))` với cùng khoá. Bảng mới phải có policy theo khoá, không dùng `using (true)`.
- Chạy lại migration cũ có policy `*_staff` / `*_all` sẽ mở lại quyền: chạy lại `20261122130000`, rồi `20261212150000` và `20261212160000`.

### Quy ước giao diện
- **Ngôn ngữ:** next-intl, cookie `NEXT_LOCALE`, 3 bản `vi` / `en` / `id` ở `messages/`. Tiếng Việt: giữ 3 tên **Telesales · Sales · Master**, "quản trị viên" (không "admin"), "Booking" (không "đặt lịch").
- **Trang** = `Page` / `PageHeader` / `PageToolbar` (trang báo cáo: `ReportToolbar`, không tiêu đề); **bảng** = `DataTable`, 20 dòng, chỉ xem. Sửa trong `AppDrawer` / `FormDrawer`, mặc định 1 cột, mở bằng icon ở cột tên.
- **Có ngày thì có lọc ngày** (`DateRangePicker`, URL `?from=&to=`). Số dư cộng dồn thì không cần.
- **Tab và bộ lọc:** đổi trang = `Tabs` gạch chân; lọc nhanh = `FilterTabs`, ngay trên `PageToolbar`; hàng lọc: nút chính → ngày → tìm → ô chọn → Xoá bộ lọc, không tự đặt `w-*`. Tím đặc chỉ cho nút chính.
- **Trạng thái chờ:** giữ dữ liệu cũ và làm mờ (`fade-load` + `is-loading`, hoặc `DataTable loading`), lần đầu thì dòng xương. Lọc ngày qua URL dùng `useRangeNav`.
- Trạng thái luôn là `StatusTag`. Xoá / cấm / đăng xuất luôn hỏi lại, không `window.confirm()`.
- Server action đã `revalidatePath` thì không gọi thêm `router.refresh()`.
- **Master chỉ dùng điện thoại:** thiết kế mobile trước; công và giá tour theo loại tiền chọn ở header (mặc định Rupiah).
- **Loại tiền chọn ở header** (cookie `currency`, mặc định Rupiah ở mọi ngôn ngữ): chỗ chỉ xem dùng `useMoney`, server dùng `getMoney` (`lib/exchange-rate.ts`), tiền quảng cáo dùng `formatAdMoney`. Ô nhập (`MoneyInput`), số trong form nhập và bản in dùng `formatRupiah`.

### Dữ liệu
- **Khách:** SĐT không trùng giữa các khách chưa xoá (so nguyên văn: `customers_phone_active_uidx`; so theo chữ số: `customers_phone_digits_uidx`). Danh sách chỉ lấy `thread_link`, không tải `thread` / `picture`.
- **Nguồn khách:** có hội thoại SMAX thì theo hội thoại (`leadSource`), không sửa tay; tạo tay thì bắt buộc chọn ở `SourceField` (WhatsApp / Instagram / Khác, Khác lưu `null`).
- **Danh sách chọn khách** dùng `usePickCustomers` (`components/customers/use-pick-customers.ts`): chỉ tải khi mở ô chọn, dùng lại 60 giây.
- **Tiền** chỉ ở thẻ liệu trình và tiền cọc của khách; lịch hẹn và tour không có cột tiền.
- **Dữ liệu nhập từ Google Sheet** có `sheet_ref`; mặc định ẩn, bật ở công tắc "Hiện dữ liệu sheet cũ". Chủ dự án chốt 16/12/2026 tạm tắt hẳn, coi như chưa nhập: cờ `SHEET_ENABLED` ở `lib/sheet-data.ts` (change `hide-sheet-data`, PR #253). Bật lại phải gộp khách trùng số trước, xem `design.md` của change.
- **Ảnh khách** ở bucket riêng tư, mở qua `/api/files`. Tài liệu và video hướng dẫn ở bucket `documents`.
- **Bảng / cột thừa** gỡ ở openspec `drop-unused-db`. Còn giữ có chủ ý: `customers.tags` (lead-form vẫn ghi tag SMAX, chưa màn nào đọc), `customers.sheet_ref` / `sheet_sessions` (dữ liệu sheet đang tạm tắt).

### Trợ lý CRM
- **Đổi luật nghiệp vụ, tên nút hay cách làm thì sửa luôn `lib/assistant-knowledge.ts`**, không thì trợ lý trả lời sai. Tên nút viết bằng khoá dịch `{nav.customers}`; `overview` không ghi công thức, tỷ lệ.
- Trợ lý xưng "em", gọi "anh/chị", nói nguyên nhân trước. Hiểu "lỗi này" nhờ `toast.error` ghi lại lỗi gần nhất, và chỉ nhận câu có trong `messages/*.json`: **báo lỗi mới phải là khoá dịch và qua `toast.error`** thì trợ lý mới giải thích được.
- **Số liệu (chỉ quản trị viên):** view ở schema `assistant` lặp lại công thức tiền, công, KPI của `lib/`; đổi công thức thì sửa cả hai nơi (openspec `assistant-admin-data`).
- **Quảng cáo (chỉ quản trị viên):** AI chỉ chọn kỳ và tên chiến dịch, số lấy từ `getAdsStats`, luật xếp nhóm ở `verdictOf` (`lib/assistant-ads.ts`; openspec `assistant-ads-card`).
- Mỗi lượt hỏi đáp lưu ở `assistant_messages` (đã che SĐT, email; chỉ server ghi). Trang **Câu hỏi trợ lý** (`/feedback/assistant`, quản trị viên, không có trong menu): lọc "Chưa có thông tin" để biết cần bổ sung gì.

### Kết nối ngoài
- **Tỷ giá IDR / VND:** Frankfurter, lỗi thì fawazahmed0 (miễn phí, không cần khoá), server lưu tạm 6 giờ; cả hai lỗi thì dùng tỷ giá gần nhất, chưa có thì `FALLBACK_RATE`.
- **Facebook Ads:** 3 tài khoản ở `FB_AD_ACCOUNTS` (`lib/marketing.ts`). `FB_TOKEN` có hạn; hết hạn hoặc thiếu quyền ở 1 tài khoản là cả số quảng cáo báo lỗi.
- **SMAX** (`SMAX_TOKEN`), **Pancake** (`PANCAKE_JWT`, khách WhatsApp đến từ quảng cáo nào), **Meta CAPI** (gửi sự kiện Lead / Schedule / Purchase).
- **Beeknoee** (`BEEKNOEE_API_KEY`, chuẩn OpenAI, **trả phí theo token từ 24/12/2026**): Kiểm tra booking, Lý do chưa đặt lịch, Trợ lý CRM và dịch đánh giá Google Maps. Model ở `lib/beeknoee.ts`. Hết số dư thì tất cả ngừng chạy.
- **`/lead-form`** nhúng trong SMAX, có đăng nhập riêng vì iframe không gửi cookie.
- **`/review`** công khai, khách không đăng nhập: chỉ server action `submitRating` ghi bảng `ratings`, kiểm lại mọi thứ gửi lên. Quản trị viên xem ở `/ratings`.

### Việc thật còn dở
- **Chờ phân tích của chủ dự án:** `close-overdue-visits`, `commission-period-lock`, `card-sale-correction`, `customer-stage-recovery`.
- **Cặp thẻ sheet / CRM:** đã dọn hết. ALIS0111 / SH01681 cố ý giữ cả hai vì nhiều khả năng là 2 lần mua (13/12 và 25/11); chưa ai mở ảnh khoản thu ALIS0111 để chốt.
- `pancake-wa-ad-attribution`: thêm `PANCAKE_JWT` vào Vercel. `fix-ig-booking-old-ads`: thử lại khi có `FB_TOKEN` mới.
- `sheet-legacy-import` 5.3: phân trang ở server nếu bật dữ liệu sheet còn chậm.
- Thử trên máy thật: form lead trong iframe SMAX, cài app lên iPhone / Android.
- Tính năng chưa ai dùng (0 dòng dữ liệu): hỏi thăm CSKH, người giới thiệu, góp ý, nghỉ phép.
- Change còn mở trong `openspec/changes/` đa số chỉ thiếu ô xem trên trình duyệt; đủ 2 tuần chạy thật thì lưu trữ.

## Nhật ký session
### 2027-01-02 — Báo cáo tài chính: 5 ô số và bảng Đối chiếu tiền thu (openspec receipt-reconciliation)
- **Thay đổi:** bỏ hết sổ thu chi theo ngày, tồn đầu tháng, trang Chi khác (PR 402). `/finance` giờ có 5 ô (Doanh số, Doanh thu, C.Nợ hiện tại, Thực thu, Chi phí Ads) và bảng Đối chiếu tiền thu theo phương thức. Quản trị viên nhập Thực nhận, Phí, Còn chờ về theo ngày; cọc tính vào Chuyển khoản (chủ dự án chốt).
- **File ảnh hưởng:** `supabase/migrations/20270102200000_cash_receipts.sql`, `lib/reconcile.ts` (+ test), `app/(app)/finance/`, `components/finance/finance-view.tsx`, `lib/{menu,assistant-knowledge}.ts`, `components/layout/app-shell.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** đã chạy migration trên DB thật 02/01/2027, đã gỡ `cash_openings`, `expenses` (trống). Chưa xem trên trình duyệt.

### 2027-01-02 — Báo cáo tài chính làm lại thành Sổ thu chi theo ngày (openspec cash-book)
- **Thay đổi:** bỏ hết trang Báo cáo tài chính cũ (PR 401, làm sai demo). `/finance` giờ là sổ thu chi từng ngày có tồn đầu, tồn cuối; nhập tồn đầu tháng 1 lần mỗi tháng; trang con Chi khác nhập Ngày, Danh mục, Số tiền, Nội dung. Chủ dự án chốt bỏ Thực nhận, Lệch thu, Chờ về vì CRM không có số đó.
- **File ảnh hưởng:** `supabase/migrations/20270102190000_cash_book.sql`, `lib/cash-book.ts` (+ test), `app/(app)/finance/`, `components/finance/`, `lib/{menu,assistant-knowledge}.ts`, `components/layout/app-shell.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** đã chạy migration trên DB thật 02/01/2027. Chưa xem trên trình duyệt.

### 2027-01-02 — Trang Báo cáo tài chính (openspec finance-report)
- **Thay đổi:** trang mới `/finance`, chỉ quản trị viên, không có ô nhập: 8 ô số, bảng Thực thu theo phương thức, bảng Chi phí (quảng cáo, công Master, hoa hồng Sales, hoa hồng giới thiệu), bảng theo ngày. Dùng lại hàm tính của các báo cáo khác. Bỏ tồn quỹ, đối chiếu sao kê, kiểm két, phí cà thẻ của bản demo vì CRM không có dữ liệu.
- **File ảnh hưởng:** `lib/finance.ts` (+ test), `lib/cash.ts` (dòng tiền có thêm phương thức), `app/(app)/finance/`, `components/finance/finance-view.tsx`, `lib/{menu,assistant-knowledge}.ts`, `components/layout/app-shell.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. `FB_TOKEN` ở `.env.local` hết hạn 05/12/2026 nên chưa thử được số quảng cáo trên máy. Thẻ ALIS0082 nghi cọc 100.000 tính hai lần (có ở sổ cọc và trong khoản thu).

### 2027-01-02 — Định nghĩa lại Doanh số, Doanh thu, Thực thu; sổ cọc có ngày nhận (openspec money-metrics-redefine)
- **Thay đổi:** Doanh số = toàn bộ bill của thẻ (trước tên Doanh thu); Doanh thu = tiền đã thu của chính các thẻ đó; Thực thu = mọi tiền nhận trong kỳ theo ngày nhận (cọc, thu ở thẻ, trả nợ), trừ hoàn, cọc tính 1 lần. Áp dụng Quản lý bán hàng (12 ô theo demo, thêm Khách cọc), Báo cáo, Báo cáo Sales, trợ lý. Hoa hồng và KPI doanh số đã đặt không đổi.
- **File ảnh hưởng:** `supabase/migrations/20270102150000_customer_deposits.sql`, `lib/{cash,deposits,cards,kpi,appointments,reports,sales-report,assistant-data,assistant-knowledge}.ts` (+ test), `app/(app)/{appointments/page.tsx,reports/actions.ts,cards/report/actions.ts}`, `components/appointments/appointments-manager.tsx`, `components/reports/{report-overview,sales-report-view,daily-section}.tsx`, `messages/*.json`, `supabase/checks/money.sql`
- **Còn dở / ghi chú:** CHƯA chạy migration trên DB thật; chạy trước khi đưa app lên. Chưa chạy thì Thực thu tạm tính cọc vào ngày bán thẻ. Khoá `revenue` trong mã và `report_kpis` là Doanh số. Chưa xem trên trình duyệt.

### 2027-01-02 — Hiệu suất cá nhân: Lịch hẹn, Khách đến theo ngày hẹn, thêm 2 ô trong ngày (openspec performance-same-day-stats)
- **Thay đổi:** tab Tổng quan có 12 ô. Lịch hẹn, Khách đến, mua, đổi, huỷ, chưa đến đếm mọi lịch có ngày hẹn trong kỳ (trước chỉ tính Booking tạo trong kỳ); thêm Lịch hẹn trong ngày, Khách đến trong ngày = lịch tạo đúng ngày hẹn. Biểu đồ, Báo cáo lịch hẹn, Chi tiết từng ngày, bảng Hiệu suất nhân viên Telesales (cả ở Báo cáo Telesales, Báo cáo) theo cùng cách đếm; bỏ `scheduledIn`.
- **File ảnh hưởng:** `lib/{telesales-personal,telesales-report,kpi,assistant-knowledge}.ts` (+ test), `app/(app)/customers/performance/actions.ts`, `components/reports/telesales-personal-view.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** biểu đồ và bảng ngày ở `/reports` vẫn đếm Lịch hẹn theo ngày tạo Booking (chốt 31/12/2026). Chưa xem trên trình duyệt.

### 2026-12-31 — Tab KPI: Tin nhắn mới của cả đội lấy từ Facebook (openspec telesales-kpi-tab)
- **Thay đổi:** xem cả đội thì ô Tin nhắn mới, Khách đến / Tin nhắn mới tính theo tin nhắn quảng cáo Facebook; từng người, bảng xếp hạng, hoa hồng vẫn theo SMAX vì Facebook không chia theo nhân viên. Facebook lỗi thì 2 ô đó hiện "—" kèm cảnh báo.
- **File ảnh hưởng:** `app/api/telesales-ad-messages/route.ts`, `components/reports/telesales-kpi-view.tsx`, `lib/{telesales-kpi,assistant-knowledge}.ts`, `messages/*.json`
- **Còn dở / ghi chú:** token Facebook hết hạn từ 05/12/2026, phải thay `FB_TOKEN` thì 2 ô này mới có số. Chưa thử với số Facebook thật.

### 2026-12-31 — Hiệu suất cá nhân: tab KPI cho Telesales (openspec telesales-kpi-tab)
- **Thay đổi:** trang chia 2 tab Tổng quan (giữ nguyên) và KPI. Tab KPI theo tháng: 5 ô so với mục tiêu, bảng xếp hạng theo Điểm KPI (trung bình % đạt, mỗi chỉ số tối đa 100%, khớp demo), modal Thiết lập KPI cho cả đội và từng người. Telesales chỉ thấy số, mục tiêu của mình; chỉ quản trị viên đặt KPI. Thêm ô Hoa hồng & thưởng tạm tính (modal Cách tính) và Việc cần làm (bấm mở trang Đặt lịch / Khách tiềm năng đã lọc sẵn qua `?todo=`). Lịch hẹn, Khách đến ở tab này đếm theo ngày hẹn như ô số trang Báo cáo.
- **File ảnh hưởng:** `supabase/migrations/20261231150000_telesales_kpis.sql`, `lib/telesales-kpi.ts` (+ test), `app/(app)/customers/performance/{page.tsx,actions.ts}`, `components/reports/{performance-tabs,telesales-kpi-view,telesales-kpi-modal,telesales-income,telesales-report-view}.tsx`, `components/{appointments/bookings-manager,customers/potential-manager}.tsx`, `lib/{smax-inbox,date-presets}.ts`, `messages/*.json`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** đã chạy migration trên DB thật (31/12/2026). Chưa xem với dữ liệu thật. Mức hoa hồng ở `COMMISSION_TIERS`, `SAME_DAY_BONUS` (`lib/telesales-kpi.ts`); chưa khoá sổ theo tháng nên sửa lịch cũ thì số tháng cũ đổi theo.

### 2026-12-31 — Tiêu đề mọi bảng màu đen, Master căn góc trên
- **Thay đổi:** tiêu đề cột của mọi bảng dùng màu chữ chính thay cho xám. Cột Nhân sự ở Quản lý bán hàng: Master ngang hàng người đầu tiên, không căn giữa.
- **File ảnh hưởng:** `components/common/antd-provider.tsx`, `app/globals.css`, `components/{appointments/appointments-manager,upsells/upsells-view}.tsx`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Quản lý bán hàng: 12 ô số theo demo, tách khách mới và khách cũ (openspec sales-management-stats)
- **Thay đổi:** hàng 1 là tiền của mọi lịch (Doanh thu, Thực thu, Công nợ, AOV, Upsale) và ô Khách cũ màu cam (doanh thu, Lịch hẹn, Đã đến). Hàng 2 chỉ đếm khách mới: Lịch hẹn, Khách đến, Khách mua, Khách huỷ, Khách đổi lịch, Chưa đến. Bỏ ô Tổng KH.
- **File ảnh hưởng:** `components/appointments/appointments-manager.tsx`, `components/common/stat-card.tsx`, `lib/{appointments,appointments.test,assistant-knowledge}.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập. Demo không ghi rõ hàng 2 chỉ là khách mới; hiểu theo nhãn "Lịch hẹn khách mới" và ô Khách cũ tách riêng.

### 2026-12-31 — Quản lý bán hàng: hàng so le xám nhẹ, cột Nhân sự chia 2 cột
- **Thay đổi:** bảng có hàng so le nền xám rất nhạt (`table-striped`), rê chuột thì đậm hơn, tiêu đề cột in đậm, chữ đen. Cột Tài chính ẩn dòng Công nợ khi hết nợ, thẻ trên điện thoại cũng vậy; còn nợ hoặc phải trả lại khách thì vẫn hiện. Cột Nhân sự: Telesales, Sales xếp dọc bên trái, Master sang bên phải (trước cả 3 xếp dọc); cột rộng 220px, Master nằm sát bên, bảng cuộn ngang 1910px.
- **File ảnh hưởng:** `components/appointments/{appointments-manager,appointment-board}.tsx`, `app/globals.css`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Hiệu suất cá nhân: bảng Chi tiết từng ngày có bộ lọc kỳ riêng (openspec telesales-personal-report)
- **Thay đổi:** bảng có bộ lọc Tháng / Quý / Tùy chọn như trang Báo cáo (dùng chung `PeriodFilter`), mở ra ở tháng này, không theo ô ngày của trang; vẫn theo người đang chọn. Số tin nhắn của bảng chỉ tải sau khi lượt SMAX của trang xong, tránh gọi dồn.
- **File ảnh hưởng:** `components/reports/{period-filter,telesales-daily-table,telesales-personal-view,daily-section}.tsx`, `components/reports/use-telesales-channels.ts`, `app/(app)/customers/performance/actions.ts`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Bảng Chi tiết từng ngày: % Khách đến / Tin nhắn thành cột cuối riêng (openspec report-message-rates)
- **Thay đổi:** cột này ra khỏi nhóm Telesales, đứng cuối bảng, căn giữa, chữ tím, tiêu đề gộp 2 hàng, như cột Khách đến / Data của bảng Telesales. Bảng dùng `sticky` để tiêu đề là bảng riêng, vì hàng tên nhóm Marketing / Telesales / Sales bị trắng trên trình duyệt chủ dự án.
- **File ảnh hưởng:** `components/reports/daily-section.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** lỗi hàng tên nhóm bị trắng không tái hiện được trên Chrome 159, chưa rõ nguyên nhân; cần chủ dự án xem lại trên trang thật (Vercel đang khoá, 402).

### 2026-12-31 — SMAX nghẽn: trang tự thử lại, không tải lại từ đầu
- **Thay đổi:** trang Hiệu suất cá nhân và bảng nhân viên Telesales tự gọi lại sau 10 giây, tối đa 3 lần, khi SMAX lỗi. Server giữ tạm (3 phút) các ngày đã tải xong nên lượt sau chỉ tải ngày còn thiếu.
- **File ảnh hưởng:** `lib/{fetch-smax,fetch-smax.test,smax-threads}.ts`, `components/reports/telesales-{personal,report}-view.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** đo từ máy 31/12 lúc SMAX bình thường: 7 ngày 1,5–2,1 giây, 1 vòng 6,8 giây. Chưa thử được đúng lúc nghẽn. Vercel đang khoá tài khoản (402).

### 2026-12-31 — Hiệu suất cá nhân Telesales: bảng Chi tiết từng ngày theo demo (openspec telesales-personal-report)
- **Thay đổi:** thêm bảng Hiệu suất nhân viên Telesales (chỉ Trưởng nhóm, quản trị viên; bấm tên là chọn người). Trang mở ra ở 7 ngày gần nhất thay cho tháng này. 3 nhóm cột Tin nhắn / Booking / Lịch hẹn & kết quả và cột Khách đến / Data, header chỉ nền xám, cuộn trong bảng, dòng Tổng cố định, nút Xuất CSV. Bỏ cột Booking có cọc, Tỉ lệ đến; Quá giờ + Chưa tới giờ gộp thành Chưa đến. Tin nhắn cũ mỗi khách chỉ nằm 1 ngày (ngày nhắn mới nhất) vì SMAX không lưu lịch sử.
- **File ảnh hưởng:** `components/reports/{telesales-daily-table,day-label,telesales-personal-view,daily-section}.tsx`, `column-tint.ts`, `lib/{smax-inbox,telesales-personal}{,.test}.ts`, `app/api/telesales-channels/route.ts`, `app/(app)/customers/performance/actions.ts`, `lib/assistant-knowledge.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Biểu đồ Theo ngày: cố định 3 chỉ số, bỏ ô chọn (openspec report-trend-compare)
- **Thay đổi:** biểu đồ luôn hiện Tiềm năng, Tổng Booking, Khách đến; ô chọn chỉ số thay bằng chú thích màu. Bỏ khung tiền riêng vì không còn chỉ số tiền.
- **File ảnh hưởng:** `components/reports/trend-section.tsx`, `reports-view.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Bảng Chi tiết từng ngày: bỏ vạch dọc trong từng nhóm, số 0 hiện "-"
- **Thay đổi:** chỉ còn vạch dọc giữa các nhóm Marketing / Telesales / Sales, các cột trong cùng nhóm không có vạch (thay quyết định vạch dọc mọi cột cùng ngày). Số 0 hiện "-" màu nhạt, cả dòng Tổng và điện thoại; "—" vẫn là không tính được.
- **File ảnh hưởng:** `components/reports/daily-section.tsx`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Bảng Hiệu suất nhân viên Telesales: bỏ card bọc ngoài
- **Thay đổi:** tiêu đề nằm ngoài, bảng sát khung, bỏ icon, cỡ dòng như bảng Sales và Master (dùng `DataTable`). Áp dụng ở trang Tổng quan báo cáo và trang Telesales, cả điện thoại.
- **File ảnh hưởng:** `components/reports/telesales-report-view.tsx`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Bảng Chi tiết từng ngày: đường kẻ ngang dưới tên nhóm
- **Thay đổi:** thêm đường kẻ ngang ngăn hàng Marketing / Telesales / Sales với hàng tên cột, cùng màu vạch dọc.
- **File ảnh hưởng:** `components/reports/daily-section.tsx`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Bảng Master: bấm số khách để xem từng đánh giá (openspec master-table-groups)
- **Thay đổi:** quản trị viên bấm số ở cột Tốt / Trung tính / Xấu / Tổng khách đánh giá thì mở cửa sổ có tên, SĐT, sao, góp ý, lúc gửi. Master Leader vẫn chỉ thấy số tổng (server không trả `reviews`).
- **File ảnh hưởng:** `components/reports/master-reviews-modal.tsx`, `components/reports/master-report-view.tsx`, `app/(app)/tour/report/actions.ts`, `lib/master-report{,.test}.ts`, `lib/assistant-knowledge.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Biểu đồ đường mượt hơn, bỏ chấm tròn
- **Thay đổi:** `TrendChart` không vẽ chấm ở từng ngày (chỉ hiện khi rê chuột, hoặc kỳ 1 ngày), đường cong không vọt quá số thật.
- **File ảnh hưởng:** `components/reports/telesales-charts.tsx`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Đánh giá: thêm cột Khách hàng, góp ý hiện đủ (openspec review-link-per-visit)
- **Thay đổi:** tab Link đánh giá có cột Khách hàng (tên, SĐT) lấy từ lịch của link riêng; link chung hiện "—". Góp ý trong bảng xuống dòng, không cắt.
- **File ảnh hưởng:** `app/(app)/ratings/page.tsx`, `components/ratings/ratings-view.tsx`, `lib/ratings.ts`, `lib/assistant-knowledge.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Báo cáo: thanh tỉ lệ đánh giá xuống dưới hàng số
- **Thay đổi:** ở khối trải nghiệm khách hàng, thanh Tốt / Trung lập / Xấu nằm dưới 8 ô số (trước ở trên).
- **File ảnh hưởng:** `components/reports/report-overview.tsx`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Bảng Chi tiết từng ngày: vạch dọc mọi cột, hiện đủ tháng
- **Thay đổi:** mỗi cột có vạch dọc ngăn cách, tiêu đề cột luôn 1 dòng ("% Khách đến / Tin nhắn"), bỏ khung cuộn dọc 560px nên bảng hiện hết các ngày trong kỳ, dòng Tổng ở cuối bảng.
- **File ảnh hưởng:** `components/reports/daily-section.tsx`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Dọn code không dùng (không đổi chức năng)
- **Thay đổi:** xoá 53 khoá dịch mỗi ngôn ngữ, prop của component chung mà không nơi nào truyền, trường server trả về không ai đọc (`previous`, `lastError`, `overdue`, `unclaimed`), hàm và kiểu chỉ test dùng (`parseISODate`, bộ lọc `salesId`, `SmaxTag`, `SmaxThread`), CSS `.tag-inline`, `.tag-motion`. Không đụng truy vấn DB, migration, công thức.
- **File ảnh hưởng:** `messages/*.json`, `components/common/`, `components/{layout,documents,leave,cards,appointments}/`, `lib/`, `types/customer.ts`, `app/globals.css`
- **Còn dở / ghi chú:** giữ lại vì chưa chắc: `SHOW_TILE_DETAILS` (tạm ẩn), `OLD_CDN` và script chuyển ảnh, cột select không đọc, 7 khoá dịch, trang chuyển hướng cũ `/customers/journey`. Chưa xem trên trang thật.

### 2026-12-31 — Bảng báo cáo: tiêu đề xám nhạt hơn, dòng Tổng cùng nền
- **Thay đổi:** lớp `head-gray` đổi sang `--muted` và phủ cả dòng Tổng, gồm ô ghim trái. Áp dụng cho bảng Telesales, Sales, Master và Chi tiết từng ngày.
- **File ảnh hưởng:** `app/globals.css`, `components/reports/{column-tint,daily-section,telesales-report-view,sales-report-view,master-report-view}`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Báo cáo: Lịch hẹn ở biểu đồ và bảng ngày sinh ra từ Booking
- **Thay đổi:** chủ dự án chốt Lịch hẹn không cộng dồn Booking của kỳ trước. Biểu đồ Theo ngày và bảng Chi tiết từng ngày dùng `scheduled`: Booking tạo ngày đó và hẹn trong kỳ, xếp vào ngày tạo, không vượt Booking. Biểu đồ khác kỳ của trang thì luôn tải riêng.
- **File ảnh hưởng:** `lib/{reports,reports.test,kpi}.ts`, `components/reports/{trend-section,daily-section}.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** ô số Lịch hẹn đầu trang vẫn đếm mọi lịch theo ngày hẹn (mẫu số của Khách đến, Hủy / Đổi lịch), chủ dự án chốt giữ nguyên. Chưa xem trên trang thật.

### 2026-12-31 — Báo cáo: bảng Chi tiết từng ngày theo demo (openspec report-message-rates)
- **Thay đổi:** bảng có kỳ riêng (Tháng / Quý / Tùy chọn, mặc định tháng này), không theo ô ngày của trang. Cột chia 3 nhóm Marketing, Telesales, Sales, tiêu đề nền xám; ngày tăng dần, dòng tổng ghim ở đáy. Tiền không ký hiệu. Bỏ cột Tiềm năng, Booking có cọc và phần trăm dưới số.
- **File ảnh hưởng:** `components/reports/{daily-section,reports-view}.tsx`, `lib/reports.ts`, `messages/*.json`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Báo cáo: ô số hiện lại % so kỳ trước
- **Thay đổi:** mũi tên và % so với kỳ liền trước hiện lại dưới số, căn trái. Dòng phụ, thanh, KPI vẫn ẩn (`SHOW_TILE_DETAILS`).
- **File ảnh hưởng:** `components/reports/report-overview.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập. Trang đang báo token Facebook Ads hết hạn từ 05/12/2026, phải thay token thì các ô quảng cáo mới có số.

### 2026-12-31 — Báo cáo: thanh Mục tiêu tháng bỏ nền, chữ nhỏ hơn
- **Thay đổi:** thanh không còn nền, viền, bóng; mọi chữ 10px (trước 11px), bánh răng nhỏ lại.
- **File ảnh hưởng:** `components/reports/report-overview.tsx`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Biểu đồ Theo ngày: chọn được Lịch hẹn
- **Thay đổi:** ô chọn chỉ số có thêm Lịch hẹn (`due`, theo ngày hẹn), đứng trước Khách đến. Mặc định vẫn là Tiềm năng, Tổng Booking, Khách đến.
- **File ảnh hưởng:** `components/reports/trend-section.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Bảng Telesales, Sales, Master: bỏ hàng nhóm màu, tiêu đề nền xám
- **Thay đổi:** 3 bảng nhân viên (trang Báo cáo và trang báo cáo riêng) còn 1 hàng tiêu đề, nền xám đậm hơn bảng thường (lớp `head-gray` ở `globals.css`). Vạch dọc giữa các nhóm cột giữ nguyên. Xoá khoá dịch `group` của `telesales`, `salesReport`, `masterReport`.
- **File ảnh hưởng:** `components/reports/{column-tint,telesales-report-view,sales-report-view,master-report-view}`, `app/globals.css`, `messages/*.json`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Báo cáo: thanh Mục tiêu tháng lên cùng hàng ô ngày
- **Thay đổi:** thanh gọn còn 2 dòng chữ, nằm sau nút Tải lại; chỗ trống dưới 800px thì tự xuống hàng riêng. Bỏ nút Đặt KPI, thay bằng bánh răng ở cuối thanh (chỉ quản trị viên). Số dưới tên thanh là KPI tháng; doanh thu, số ngày còn lại xem khi rê chuột. Bỏ vạch thời gian trên thanh.
- **File ảnh hưởng:** `components/reports/{report-overview,reports-view,report-toolbar}.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Báo cáo: tỉ lệ cạnh số, thêm ô Lịch hẹn mới, bỏ ô Không đến (openspec reports-overview-kpi)
- **Thay đổi:** các ô Booking và lịch hiện tỉ lệ chữ nhỏ cạnh số ("6 - 3%"): Tổng Booking / Tin nhắn; Booking mới, cũ / Tổng Booking; Lịch hẹn mới, Hủy / Đổi, Khách đến / Lịch hẹn; Khách mua, Không mua / Khách đến. Lịch hẹn mới (`newDue`) = ngày hẹn và ngày tạo Booking cùng trong kỳ, đứng sau Lịch hẹn. Dòng phụ, thanh, KPI vẫn ẩn (`SHOW_TILE_DETAILS`).
- **File ảnh hưởng:** `lib/reports.ts`, `app/(app)/reports/actions.ts`, `components/reports/{report-overview,reports-view}.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** ô Lịch hẹn không có tỉ lệ vì là mẫu số. Chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Báo cáo: ô số tạm chỉ còn 2 dòng (nhãn, số)
- **Thay đổi:** 21 ô số tạm ẩn % so kỳ trước, dòng phụ, thanh tiến độ và mức đạt KPI. Hiện lại: `SHOW_TILE_DETAILS = true`. Thanh Mục tiêu tháng và Trải nghiệm khách hàng giữ nguyên.
- **File ảnh hưởng:** `components/reports/report-overview.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** hiện lại thì khôi phục câu về phần trăm, mũi tên, số huỷ / đổi trong chatbot. Chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Báo cáo: thanh Mục tiêu tháng theo demo
- **Thay đổi:** thanh luôn đủ khung như demo (nền tím nhạt, thanh tiến độ, vạch thời gian, Còn thiếu, Cần đạt mỗi ngày, Dự báo) kể cả khi chưa đặt KPI: số cần KPI hiện "—", quản trị viên có nút Đặt KPI ngay trên thanh. Nền tím chỉ dùng ở thanh này, các ô số vẫn nền trắng.
- **File ảnh hưởng:** `components/reports/{report-overview,reports-view}.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** DB thật chưa có KPI nào. Chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Ô số ở Báo cáo không vỡ dòng trên màn nhỏ
- **Thay đổi:** chữ nhãn, dòng phụ, số trong `StatRow` co theo bề ngang ô (9–11px, số 13–20px) từ 840px; dòng phụ và % tăng giảm luôn cùng 1 dòng, dài quá thì cắt "…" (rê chuột xem đủ). Ô Hủy / Đổi lịch chỉ hiện 2 số "15 / 16". Áp dụng cả Báo cáo Sales, Quản lý bán hàng.
- **File ảnh hưởng:** `components/common/stat-card.tsx`, `components/reports/report-overview.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** đã chụp thử trang Báo cáo bằng dữ liệu giả ở 1180, 1280, 1440, 1600px; chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Nhãn xanh lá về màu xanh nhạt cũ (openspec unified-colors)
- **Thay đổi:** nhãn xanh (Đã xác nhận, Đã đến, Hoàn thành…) dùng lại xanh gốc của antd `#52c41a` như trước 30/12; cả sáng và tối.
- **File ảnh hưởng:** `components/common/antd-provider.tsx`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Báo cáo: Trải nghiệm khách hàng đủ 8 ô theo demo (openspec reports-overview-kpi)
- **Thay đổi:** thêm ô Khiếu nại, Chưa xử lý, Tỷ lệ khiếu nại; cả 3 hiện "—" (chủ dự án chốt làm giao diện trước). Ô Tổng đánh giá có dòng "n phản hồi". 8 ô 1 hàng từ 840px, hẹp hơn 4 ô, điện thoại 2 ô.
- **File ảnh hưởng:** `components/reports/report-overview.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa có nơi ghi khiếu nại; có rồi thì nối số vào 3 ô. Chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Ô số tiền hiện đủ số, chữ tự nhỏ lại khi dài
- **Thay đổi:** bỏ viết gọn (triệu, nghìn, Tr) ở ô số, KPI, mục tiêu tháng của Báo cáo, Báo cáo Sales, Quản lý bán hàng. `FitMoney` tự chọn cỡ chữ theo độ dài số và bề ngang ô. Tâm biểu đồ tròn và số trên cột biểu đồ vẫn viết gọn.
- **File ảnh hưởng:** `components/common/{fit-money,stat-card}.tsx`, `components/reports/{report-overview,sales-report-view}.tsx`, `components/appointments/appointments-manager.tsx`, `lib/{currency,reports.test,assistant-knowledge}.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Trang Báo cáo: biểu đồ Theo ngày hiện tối đa 7 ngày, dài hơn thì cuộn ngang
- **Thay đổi:** mở ra ở ngày đầu kỳ (bên trái), cuộn sang phải xem ngày mới hơn; ngày nào cũng có nhãn.
- **File ảnh hưởng:** `components/reports/trend-section.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-31 — Bảng Telesales, Sales, Master: bỏ nền màu ở cột
- **Thay đổi:** các cột chính (Tổng tin nhắn, Tổng Booking, Lịch hẹn, Doanh thu, Tổng tour…) nền trắng, vẫn in đậm; tiêu đề nhóm ở tầng trên giữ màu.
- **File ảnh hưởng:** `components/reports/{column-tint.ts,telesales-report-view.tsx,sales-report-view.tsx,master-report-view.tsx}`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-30 — Báo cáo: 3 hàng 7 ô theo demo mới (openspec reports-overview-kpi)
- **Thay đổi:** giữ thanh Mục tiêu tháng; bỏ Hành trình khách hàng và 3 khối, giữ Trải nghiệm khách hàng ở cuối (chưa có khiếu nại vì CRM chưa ghi), thay bằng 3 hàng Telesales / Sales / Marketing, mỗi hàng 7 ô. Ô Lịch hẹn = mọi lịch có ngày hẹn trong kỳ. Khách mua = khách đến đã bán thẻ (cả phễu, biểu đồ, bảng ngày của trang), Không mua = phần còn lại. Thêm Booking mới / cũ, CP / Lịch hẹn, Công nợ. KPI còn 17 chỉ số. Không có migration mới.
- **Sửa tiếp cùng ngày:** bỏ nền màu ở thanh mục tiêu và ô chính; các ô dùng `StatCard` / `StatRow` chung của hệ thống (icon, nhãn xám, số), bỏ tiêu đề Telesales / Sales / Marketing; 3 cột bên phải cùng màu tím, 4 ô Telesales bên trái màu xanh lá cho khỏi trùng; % Ads đứng đầu hàng Marketing. % Khách đến / Tin nhắn tính tất cả khách đến (trước chỉ khách tạo trong kỳ).
- **File ảnh hưởng:** `lib/{reports,report-kpi,kpi,assistant-knowledge}.ts` (+ test), `app/(app)/reports/actions.ts`, `components/reports/{report-overview,kpi-drawer,reports-view}.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** chi phí mỗi bước chia cho mọi khách, vì CRM chưa lưu khách nào đến từ quảng cáo. Chưa xem trên trang thật có đăng nhập.

### 2026-12-30 — Báo cáo: ô số theo demo, KPI chỉnh được (openspec reports-overview-kpi)
- **Thay đổi:** 16 ô số ở /reports thay bằng Mục tiêu tháng, Hành trình khách hàng (lọc theo bộ phận), 3 khối Marketing / Telesales / Sales, Trải nghiệm khách hàng. Quản trị viên đặt KPI theo tháng cho 23 chỉ số (`KPIS`, `lib/report-kpi.ts`), tháng chưa đặt lấy tháng gần nhất. Hủy và Đổi lịch tách riêng; Đến, Không đến, Hủy, Đổi chia cho mọi lịch có ngày hẹn trong kỳ (`due`). Demo có Khiếu nại, Nợ quá hạn: CRM chưa có dữ liệu nên không làm.
- **File ảnh hưởng:** `supabase/migrations/20261230150000_report_kpis.sql`, `lib/{report-kpi,reports,ratings,master-report,assistant-knowledge}.ts` (+ test), `app/(app)/reports/{actions.ts,page.tsx}`, `components/reports/{report-overview,kpi-drawer,reports-view}.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** migration ĐÃ chạy trên DB thật 30/12 (qua Supabase MCP, theo yêu cầu người dùng). Chưa xem trên trang thật có đăng nhập.

### 2026-12-30 — Lịch hẹn là con của Booking (openspec appointment-child-of-booking)
- **Thay đổi:** Lịch hẹn = Booking tạo trong kỳ và hẹn trong kỳ (`scheduledIn`, `lib/kpi.ts`). Báo cáo: bỏ ô Tiềm năng, thêm ô Lịch hẹn. Bảng Hiệu suất nhân viên Telesales (cả Báo cáo Telesales): Lịch hẹn và cột kết quả theo cách này; trang Hiệu suất cá nhân cũng vậy. Ô Đã đến vẫn theo ngày hẹn, gồm Booking kỳ trước, nên cao hơn bảng. Không có migration.
- **File ảnh hưởng:** `lib/{kpi,reports,telesales-report,telesales-personal,assistant-knowledge}.ts` (+ test), `app/(app)/{reports,customers/performance}/actions.ts`, `components/reports/reports-view.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật.

### 2026-12-30 — Bảng Telesales thêm cột Khách đến / Data (openspec telesales-arrived-data)
- **Thay đổi:** cột cuối bảng Hiệu suất nhân viên Telesales (Báo cáo Telesales và Báo cáo) = Khách đến chia Tin nhắn mới (Data). Dòng Tổng chỉ lấy khách đến của nhân viên có tag SMAX. Không có migration.
- **File ảnh hưởng:** `components/reports/telesales-report-view.tsx`, `lib/{telesales-report,assistant-knowledge}.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật.

### 2026-12-30 — Đọc SMAX qua được đợt treo nhiều lượt liền (openspec smax-hedge-retries)
- **Thay đổi:** `/api/telesales-data` báo hết giờ vì SMAX nghẽn từng đợt (đo 30/12: 40 giây tới hơn 2 phút). Nay gọi thêm lượt ở giây 2,5 / 7,5 / 17,5 / 37,5, lấy lượt về trước; tổng chờ tối đa 45 giây. Lúc nghẽn SMAX còn trả danh sách rỗng kèm mã 201: cả 7 kênh rỗng thì báo lỗi, không ra số 0. Câu báo hết giờ bỏ số 15 giây.
- **File ảnh hưởng:** `lib/{hedge,smax-threads}.ts` (+ test), `lib/errors/index.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật. SMAX nghẽn quá 45 giây thì vẫn báo lỗi.

### 2026-12-30 — Bảng Telesales không chờ lượt tra SĐT Instagram khi SMAX treo (openspec smax-ig-lookup-timeout)
- **Thay đổi:** SMAX treo chập chờn làm cột Tin nhắn tải mãi. Có hội thoại rồi thì chỉ chờ lượt "Instagram có SĐT" thêm 2 giây (`IG_GRACE`); quá thì có thể đếm dư vài khách nhắn cả hai kênh.
- **File ảnh hưởng:** `lib/smax-threads.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật. Lượt tải hội thoại chính bị treo thì vẫn chờ tới khoảng 30 giây rồi báo lỗi.

### 2026-12-30 — Cả hệ thống dùng chung 3 màu tím, cam, hồng (openspec unified-colors)
- **Thay đổi:** nhóm cột ở bảng Telesales, Sales, Master dùng đúng 3 màu của biểu đồ Theo ngày. Bỏ xanh dương (`--info`), bỏ `--chart-4`, `--chart-5`; biểu đồ hơn 3 mục dùng sắc nhạt của 3 màu (`chartColor`). Màu Tag của antd, kể cả màu lưu trong DB, quy về bảng màu này ở `antd-provider.tsx`. Xanh lá, đỏ chỉ còn nghĩa tốt / xấu. Không có migration.
- **File ảnh hưởng:** `app/globals.css`, `components/common/{antd-provider,stat-card}.tsx`, `components/reports/*`, `components/customers/*`, `lib/{chart-colors,assistant-knowledge}.ts`, `types/leave.ts`
- **Kèm theo:** cột Nội dung ở tab Google Maps (`external-reviews-view.tsx`) hiện đủ chữ, rộng hết bảng.
- **Còn dở / ghi chú:** chưa xem trên trang thật. Giữ nguyên màu logo WhatsApp / Instagram, huy hiệu hạng, trang `/review`, ảnh voucher, hình thời tiết.

### 2026-12-30 — Bảng Chi tiết theo Master chia nhóm theo demo (openspec master-table-groups)
- **Thay đổi:** tiêu đề 2 tầng Lượt thực hiện, Doanh thu và hoa hồng, Đánh giá của khách hàng ở Báo cáo Master và Báo cáo; thêm số hoá đơn, đánh giá theo Master (Tốt 4–5 sao, Trung tính 3, Xấu 1–2; mỗi khách 1 lần cho mỗi Master, lấy lần mới nhất), ô chọn 1 Master. Bỏ cột Chưa xác nhận (còn ở ô số). "Công tour" → "Hoa hồng" ở báo cáo này. Master Leader thấy số tổng đánh giá: server đọc `ratings` bằng admin client sau khi kiểm quyền, RLS giữ nguyên. Không có migration.
- **File ảnh hưởng:** `lib/{master-report,master-report.test,ratings,assistant-knowledge}.ts`, `app/(app)/tour/report/actions.ts`, `components/reports/{master-report-view,reports-view}.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật. Lúc làm mới có 2 lượt đánh giá trong CRM nên nhóm Đánh giá gần như trống.

### 2026-12-30 — Đánh giá Google Maps, tự dịch 3 ngôn ngữ (openspec external-reviews)
- **Thay đổi:** `/ratings` chia tab: Link đánh giá (như cũ) và mỗi nguồn ngoài một tab, trước mắt là Google Maps. DB: `review_sources` (thêm nguồn = thêm 1 dòng, không sửa mã) và `external_reviews`. Nút Nhập Excel; nhập lại không nhân đôi. AI (Beeknoee) dịch sang vi / en / id rồi lưu ở `translations`, đổi ngôn ngữ không gọi AI lại.
- **File ảnh hưởng:** `supabase/migrations/20261230100000_external_reviews.sql`, `app/(app)/ratings/*`, `components/ratings/*`, `lib/{external-reviews,external-reviews-server,assistant-knowledge}.ts`, `hooks/use-range-nav.ts`, `messages/*.json`
- **Còn dở / ghi chú:** migration ĐÃ chạy trên DB thật 30/12 (qua Supabase MCP, theo yêu cầu người dùng), đã nhập và dịch đủ 63 bài của file 29/12. PR #361 đã merge. Bảng ẩn đánh giá chỉ chấm sao, ô số vẫn tính (yêu cầu sau khi merge). Chưa xem trên trình duyệt. File Excel có tên khách, không đưa vào repo.

### 2026-12-29 — Bảng Theo từng Sales chia nhóm theo demo (openspec sales-table-groups)
- **Thay đổi:** tiêu đề 2 tầng Khách hàng, Doanh thu và thanh toán, Hiệu quả bán hàng, Thu nhập ở Báo cáo Sales và Báo cáo; thêm Khách mua (chia Khách đến), số thẻ bán thêm (`upsaleCards`), thanh Tỷ trọng doanh thu; Báo cáo Sales có ô chọn 1 nhân viên. Bỏ cột Không mua, Tỉ lệ chốt. Đổi nhãn G.Trị thẻ bán → Doanh thu, Đã thu → Thực thu. Màu nhóm cột dùng chung với bảng Telesales ở `column-tint.ts`. Cách tính Thực thu, Công nợ giữ nguyên (chủ dự án chốt). Không có migration.
- **File ảnh hưởng:** `components/reports/{sales-report-view,telesales-report-view,count-share}.tsx`, `components/reports/column-tint.ts`, `lib/{sales-report,sales-report.test,assistant-knowledge}.ts`, `messages/*.json`
- **Còn dở / ghi chú:** đã dựng thử bảng thật với số minh hoạ, chưa xem trên trang thật có đăng nhập.

### 2026-12-29 — Bảng Hiệu suất nhân viên Telesales chia nhóm theo demo (openspec telesales-table-groups)
- **Thay đổi:** tiêu đề 2 tầng: Tin nhắn (khách SMAX mới, cũ, tổng), Booking (lịch CRM), Kết quả lịch hẹn (Lịch hẹn, Khách đến, Đến trong ngày, Khách mua, Khách huỷ, Đổi lịch, Chưa đến). Bỏ cột KH đến / Booking, KH đến / Data, Voucher. Tổng Booking nay chia Tổng tin nhắn (trước chia Data). Chủ dự án bỏ nhóm Trạng thái của demo. Báo cáo Telesales: bảng rộng hết trang, biểu đồ nguồn lên hàng phễu. Tiêu đề nhóm và cột tổng có nền màu riêng (`TINT`). Không có migration.
- **File ảnh hưởng:** `lib/{telesales-report,telesales-report.test,assistant-knowledge}.ts`, `app/(app)/reports/telesales/actions.ts`, `components/reports/telesales-report-view.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** mới xem khung bảng bằng số minh hoạ, chưa xem trên trang thật có đăng nhập.

### 2026-12-29 — Tỉ lệ trong bảng xuống dòng dưới số, căn phải
- **Thay đổi:** mọi bảng có số kèm tỉ lệ dùng chung `CountShare`: số ở trên, tỉ lệ nhỏ ở dưới, căn phải (Báo cáo theo ngày, bảng Telesales, Báo cáo SMAX, Báo cáo lịch hẹn ở Hiệu suất cá nhân). Bản điện thoại (`MetricList`) cũng để tỉ lệ ở dòng dưới. Ô số thống kê giữ nguyên.
- **File ảnh hưởng:** `components/reports/{count-share,reports-view,telesales-report-view,telesales-personal-parts}.tsx`, `components/customers/smax-report-tables.tsx`, `components/common/metric-list.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-29 — Hiệu suất cá nhân: bỏ khối Việc cần làm (openspec telesales-personal-report)
- **Thay đổi:** bỏ bảng Việc cần làm. Ô Quá hạn liên hệ lại ở Năng suất làm việc giữ nguyên cách tính, giờ server đếm thẳng (`countLate`), không tải danh sách khách nữa. Biểu đồ Booking theo ngày: 2 cột cùng ngày sát nhau khi kỳ ít ngày (`pairWidth`). Hàng Khách mới theo kênh / Báo cáo lịch hẹn chia 6:4 như hàng trên.
- **File ảnh hưởng:** `components/reports/{telesales-personal-view,telesales-charts}.tsx`, `app/(app)/customers/performance/actions.ts`, `lib/{telesales-personal,assistant-knowledge}.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập.

### 2026-12-29 — Bỏ Câu hỏi trợ lý khỏi menu (openspec crm-assistant)
- **Thay đổi:** menu của quản trị viên không còn mục Câu hỏi trợ lý. Trang vẫn mở được bằng địa chỉ `/feedback/assistant`, vẫn chỉ quản trị viên (cờ `hidden` ở `lib/menu.ts`).
- **File ảnh hưởng:** `lib/{menu,menu.test,assistant-knowledge}.ts`, `components/layout/app-shell.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** không.

### 2026-12-29 — Hiệu suất cá nhân: Năng suất làm việc, icon kênh, ô số theo thẻ chung (openspec telesales-personal-report)
- **Thay đổi:** ô số dùng lại `StatCard` (bỏ thẻ tô màu riêng). Thêm khối Năng suất làm việc: thời gian phản hồi (`replyStats`, trung vị, từ `replied_first` có sẵn trên hội thoại SMAX, không tốn lượt gọi), quá hạn liên hệ lại trong kỳ, Booking ảo (nhóm của Kiểm tra booking, đọc bằng admin client, chỉ trả số đếm). Icon WhatsApp / Instagram ở bảng kênh, gồm cả Báo cáo SMAX.
- **File ảnh hưởng:** `components/reports/{telesales-personal-view,telesales-personal-parts}.tsx`, `components/customers/smax-report-tables.tsx`, `lib/{smax-inbox,smax-threads,assistant-knowledge}.ts`, `app/(app)/customers/performance/actions.ts`, `app/api/telesales-channels/route.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập. PR #353 đã merge.

### 2026-12-29 — Hiệu suất cá nhân: ô số, biểu đồ, báo cáo lịch hẹn theo demo (openspec telesales-personal-report)
- **Thay đổi:** 8 ô số thành 10 ô như demo, thêm Tin nhắn và Khách tiềm năng (`potentialOf`: khách mới có tag Tiềm năng hoặc đã Booking); tỉ lệ xuống dòng dưới, chữ bằng nửa số. Biểu đồ đường thành cột (`DayBarChart`), bỏ biểu đồ tròn, thêm bảng Báo cáo lịch hẹn theo kênh. Tỉ lệ đến nay chia mọi lịch hẹn (trước bỏ lịch chưa tới giờ). Bỏ % so với kỳ trước nên không còn đọc lịch kỳ trước.
- **File ảnh hưởng:** `components/reports/{telesales-personal-view,telesales-personal-parts,telesales-charts}.tsx`, `lib/{telesales-personal,telesales-report,smax-inbox,assistant-knowledge}.ts`, `app/(app)/customers/performance/actions.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trang thật có đăng nhập. Bảng Chi tiết từng ngày chưa có cột Tin nhắn, Tiềm năng như demo.

### 2026-12-29 — Hiệu suất cá nhân: tải nhanh hơn, % chữ nhỏ (openspec telesales-personal-report)
- **Thay đổi:** số từ DB tải sẵn ở server, trang mở ra là có; việc cần làm gộp chung 1 lượt gọi (`getPersonalData`) vì trình duyệt chạy server action lần lượt. Bỏ `useTransition`: React gộp các lượt chờ nên cả trang mờ tới khi SMAX xong. Chỉ ô Data, KH đến / Data và bảng kênh còn chờ SMAX (đo từ máy, cả tháng 12: 5–7 giây). 
- **File ảnh hưởng:** `app/(app)/customers/performance/*`, `components/reports/{telesales-personal-view,count-share}.tsx`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt, chưa đo trên Vercel. PR #352 của trang này đã merge 29/12.

### 2026-12-29 — Trang Hiệu suất cá nhân của Telesales (openspec telesales-personal-report)
- **Thay đổi:** trang mới `/customers/performance` theo bản demo của chủ dự án, chỉ lấy chỉ số có dữ liệu thật: việc cần làm ngay, 8 ô số, xu hướng, kết quả lịch hẹn, khách mới theo kênh, chi tiết từng ngày. Telesales chỉ nhận số của mình (`personalStaffId` khoá ở server); Trưởng nhóm, quản trị viên chọn từng người hoặc cả đội. Bấm tên ở bảng Hiệu suất nhân viên Telesales mở đúng người, đúng kỳ. Không có migration.
- **File ảnh hưởng:** `lib/{telesales-personal,telesales-personal-server,permissions,menu,assistant-knowledge}.ts`, `app/(app)/customers/performance/*`, `app/api/telesales-channels/route.ts`, `components/reports/{telesales-personal-view,telesales-report-view}.tsx`, `components/layout/app-shell.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Chưa làm điểm KPI, xếp hạng (chờ chủ dự án chốt mục tiêu, trọng số) và thu nhập (chờ luật hoa hồng Telesales); lý do bỏ các chỉ số khác của demo ở `proposal.md`.

### 2026-12-29 — Cửa sổ Tin nhắn: chuyển kênh WA / IG, AI dịch sang tiếng Việt (openspec chat-channel-switch-translate)
- **Thay đổi:** khách có tin ở kênh khác (tìm theo SĐT) thì có nút chuyển `IG` / `WA-xxxx`, "Mở trong SMAX" theo kênh đang xem. Giao diện tiếng Việt có nút Dịch tiếng Việt / Xem bản gốc: dịch từng tin bằng Beeknoee, chỉ chạy khi bấm, không lưu DB; SĐT, email, link được che trước khi gửi rồi điền lại (`reversibleMask`). Nhãn "Có tin mới" ở tóm tắt AI tính theo mọi kênh. Không có migration.
- **File ảnh hưởng:** `lib/{booking-check,booking-check-server,chat-summary,smax-messages,assistant-knowledge}.ts`, `app/(app)/appointments/actions.ts`, `components/appointments/{messages-modal,chat-bubbles}.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** đã thử dịch với AI thật bằng đoạn chat tự soạn; chưa xem trên trình duyệt. Tab Hội thoại ở hồ sơ 360° chưa có 2 nút này.

### 2026-12-29 — Xoá bảng, cột không dùng (openspec drop-unused-db)
- **Thay đổi:** migration xoá 3 bảng 0 dòng (`appointment_performers`, `appointment_photos`, `customer_reminders`) cùng hàm, trigger, policy, cron đi kèm và 5 cột (`customers.rating` / `voucher_code` / `voucher_date`, `clinic_appointments.service_ids`, `customer_portrait_entries.message_ref`). Code thôi đọc các chỗ này; popup 360° bỏ khung "Việc tiếp theo" (luôn trống).
- **File ảnh hưởng:** `supabase/migrations/20261229150000_drop_unused.sql`, `app/(app)/{appointments,customers,services}/*`, `components/{appointments,customers}/*`, `lib/{appointments,customers,customer-options,chat-summary}.ts`, `types/{appointment,customer,customer-360}.ts`, `messages/*.json`, `openspec/changes/drop-unused-db/`
- **Còn dở / ghi chú:** PR #349 đã merge; migration ĐÃ chạy trên DB thật 29/12 sau khi production lên bản mới (qua Supabase MCP, theo yêu cầu người dùng). Còn xoá tay bucket `ba-photos` ở Dashboard. Chưa xem trên trình duyệt.

### 2026-12-29 — Thẻ đã hoàn hết tiền không còn tính là Đã mua (openspec refunded-card-no-purchase)
- **Thay đổi:** thẻ hoàn hết số đã thu (gồm cọc) thì lịch hiện lại Đã đến, Sales chọn được Đã đến không mua; hoàn một phần vẫn là Đã mua. Luật ở `isSoldCard`, server hỏi qua `soldAppointmentIds`. Khách mua / Trung bình đơn ở dải số liệu Quản lý bán hàng cũng bỏ các thẻ này. Không có migration.
- **File ảnh hưởng:** `lib/{cards,sold-appointments,ratings-server,assistant-knowledge}.ts`, `app/(app)/appointments/*`, `app/(app)/customers/customer-360-actions.ts`, `components/appointments/*`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. ALIS0344 cần ghi hoàn tiền rồi Sales đổi trạng thái lịch. Trang báo cáo Sales vẫn đếm thẻ đã hoàn hết vào số khách mua.

### 2026-12-29 — Link đánh giá riêng cho từng khách đã mua (openspec review-link-per-visit)
- **Thay đổi:** `/customers/bookings` thêm cột Link đánh giá, icon copy, chỉ ở lịch có thẻ chưa huỷ. Link `/review?visit=<id lịch>` hiện sẵn Sales, Master của lịch (thiếu ai thì khách chọn người đó), mỗi lịch 1 lượt, lưu `ratings.appointment_id`. Link chung `/review` giữ nguyên.
- **File ảnh hưởng:** `supabase/migrations/20261229100000_ratings_appointment.sql`, `app/review/*`, `lib/{ratings,ratings-server,assistant-knowledge}.ts`, `components/ratings/review-form.tsx`, `components/appointments/bookings-manager.tsx`, `messages/*.json`, `openspec/changes/review-link-per-visit/`
- **Còn dở / ghi chú:** migration ĐÃ chạy trên DB thật 29/12 (qua Supabase MCP, theo yêu cầu người dùng). Chưa xem trên trình duyệt. Trang `/ratings` chưa hiện tên khách của lượt gửi từ link riêng.

### 2026-12-29 — Trạng thái "Đã mua", cột Trạng thái Sales ở Booking (openspec bookings-sales-status)
- **Thay đổi:** bảng `/customers/bookings` thêm cột Trạng thái Sales sau cột Trạng thái, hiện trạng thái của chính lịch đó, chỉ xem. Lịch Đã đến mà có thẻ chưa huỷ thì hiện "Đã mua" ở mọi bảng, bộ lọc và hồ sơ 360° (`shownVisitStatus`), không lưu DB.
- **File ảnh hưởng:** `components/appointments/*`, `lib/{appointments,sold-appointments,assistant-knowledge}.ts`, `types/appointment.ts`, trang Khách hàng / Booking / Quản lý bán hàng / 360°, `messages/*.json`, `openspec/changes/bookings-sales-status/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration, lịch cũ có thẻ tự hiện Đã mua. Khách mua vẫn tính là khách đến, lọc Đã đến gồm cả Đã mua. Đã nối tay thẻ SH01747 (thẻ duy nhất chưa có lịch) vào lịch CRM 03/12 11:35 và gán Sales cho lịch đó, theo yêu cầu chủ dự án; bản cũ ở `~/lavian-backup/link-SH01747-20261229.json` và `move-SH01747-20261229.json`.

### 2026-12-28 — Khách đánh giá Sales, Master, cơ sở qua link (openspec customer-ratings)
- **Thay đổi:** trang công khai `/review` (chọn Sales, chọn Master, chấm 1–5 sao 3 mục, góp ý không bắt buộc, luôn tiếng Indonesia, màu theo logo). Trang `/ratings` cho quản trị viên: lọc ngày / Sales / Master, điểm trung bình, chi tiết kèm giờ gửi và thiết bị. Menu tài khoản có "Link đánh giá" cho mọi nhân viên.
- **File ảnh hưởng:** `supabase/migrations/20261228150000_ratings.sql`, `app/review/*`, `app/(app)/ratings/page.tsx`, `components/ratings/*`, `lib/{ratings,ratings-server,menu,assistant-knowledge}.ts`, `proxy.ts`, `app/providers.tsx`, `components/layout/app-shell.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** Migration ĐÃ chạy trên DB thật 28/12 (qua Supabase MCP, theo yêu cầu người dùng). PR #344 đã merge; đã xem `/review` trên production ở cỡ điện thoại, chưa gửi thử lượt nào. PR #345 nới ô ngôn ngữ của lead-form. Chủ dự án chê bản đầu xấu, padding nhiều: làm lại ở nhánh `claude/review-redesign`, bỏ ô ngôn ngữ, chọn người xong mới hiện sao. Đánh giá ẩn danh, không gắn hồ sơ khách. Giới hạn 20 lượt / giờ / mạng. Thống kê theo nhân viên làm sau.

### 2026-12-28 — Chọn loại tiền và tỷ giá theo ngày ở header (openspec header-currency)
- **Thay đổi:** header có ô chọn VND / IDR kèm tỷ giá đang dùng (điện thoại: tỷ giá trong danh sách mở ra). Mặc định Rupiah ở mọi ngôn ngữ, nhớ bằng cookie. Tỷ giá cố định 1,6 thay bằng tỷ giá lấy hằng ngày (khoảng 1,41), nên số VND thấp hơn trước khoảng 12%. Marketing, công và giá tour của Master, số liệu Trợ lý CRM cùng theo ô chọn; công Master không còn làm tròn nghìn.
- **File ảnh hưởng:** `lib/currency.ts`, `lib/exchange-rate.ts`, `components/common/currency.tsx`, `components/layout/currency-select.tsx`, `components/layout/app-shell.tsx`, `hooks/use-money.ts`, `lib/{reports,assistant-data,assistant-server,assistant-knowledge}.ts`, các màn Báo cáo / Marketing / Tour / Lịch sử, `messages/*.json`
- **Còn dở / ghi chú:** bản đầu (PR #342) mặc định VND, chủ dự án báo nhầm nên đổi sang Rupiah cùng ngày; Master trước đây luôn thấy VND, giờ phải tự chọn. Chưa xem trên trình duyệt. Số VND của kỳ cũ đổi theo tỷ giá hôm nay vì không lưu tỷ giá từng ngày. Không có migration.

### 2026-12-28 — Trợ lý CRM: lệnh gạch chéo /new, /help… (openspec assistant-commands)
- **Thay đổi:** gõ `/` ở ô nhập hiện danh sách lệnh: `/help`, `/new` (phiên mới, dùng lại API xoá hội thoại, không hỏi lại), `/feedback`; quản trị viên thêm `/revenue`, `/ads`. Nhận cả chữ bị Telex thêm dấu (`/ád`). Lệnh sai không gửi cho AI. Đang xoá hội thoại thì chưa nhận câu mới.
- **File ảnh hưởng:** `lib/assistant-commands.ts` (+ test), `components/layout/assistant.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/assistant-commands/`
- **Còn dở / ghi chú:** đã xem trên trang tĩnh với dữ liệu mẫu (máy tính, điện thoại); chưa thử trên CRM thật. Thêm lệnh: thêm vào `COMMANDS`, nhãn `assistant.commands`, xử lý ở `run`.

### 2026-12-28 — Nâng cấp dịch vụ khi Master đã nhận tour (openspec upgrade-after-claim)
- **Thay đổi:** Master đã nhận tour, chưa xác nhận: Sales đổi được dòng thẻ sang dịch vụ khác cùng nhóm có giá cao hơn, tour đổi theo và giữ Master. Tour đã xác nhận thì khoá. Tour tới ngày vẫn hỏi khách đã làm dịch vụ cũ chưa.
- **File ảnh hưởng:** `supabase/migrations/20261228100000_upgrade_after_claim.sql`, `components/cards/edit-item-button.tsx`, `app/(app)/cards/actions.ts`, `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/upgrade-after-claim/`
- **Còn dở / ghi chú:** migration đã chạy trên Supabase 28/12, kiểm lại bằng quyền Sales đạt. typecheck, lint, test đạt; chưa xem trên trình duyệt. Chưa tour nào của thẻ từng được xác nhận (0/281) nên khoá "đã xác nhận" hiện chưa có tác dụng.

### 2026-12-28 — Sửa thẻ ALIS0330 theo hoá đơn nâng cấp (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** Hairstroke 6D Mix 3.000.000 Rp thành Hairstroke 9D 4.000.000 Rp (đổi cả dịch vụ của tour), thêm khoản thu 1.000.000 Rp theo biên lai 27/12/2026 16:06. Hết nợ.
- **File ảnh hưởng:** không có (chỉ dữ liệu; có trong `card_audit`)
- **Còn dở / ghi chú:** bản cũ ở `~/lavian-backup/upgrade-ALIS0330-20261228.json`. Trong ngày đã 3 lần sửa tay (ALIS0095, CB0331, ALIS0330) vì `update_treatment_card_item` chặn đổi dịch vụ khi Master đã nhận tour, kể cả quản trị viên.

### 2026-12-28 — Sales tạo thẳng tour laser tiếp theo ở gói full treatment (openspec extend-laser-session)
- **Thay đổi:** thẻ có "Laser Removal (full treatment)" đã hết buổi thì Sales vẫn chọn được trong cửa sổ Tạo tour, tạo xong số buổi tự cộng 1. "Laser Removal (once)" và dịch vụ khác vẫn chỉ quản trị viên tạo thêm.
- **File ảnh hưởng:** `lib/cards.ts` (`extendsLaser`), `app/(app)/cards/actions.ts`, `components/cards/card-drawer.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/extend-laser-session/`
- **Còn dở / ghi chú:** không có migration. typecheck, lint, test đạt; chưa xem trên trình duyệt.

### 2026-12-28 — Sửa thẻ CB0331 theo hoá đơn nâng cấp, bỏ 1 lịch trùng (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** CB0331: Hairstroke 9D 4.000.000 Rp thành Micro Hairstroke 5.000.000 Rp (đổi cả dịch vụ của tour), Nano Lip giữ 4.000.000 Rp. Khoản thu nhập ngày 28/12 (4.000.000 Rp) sửa thành 2 khoản theo biên lai 27/12/2026: 3.000.000 Rp 16:16 và 2.000.000 Rp 16:17. Tổng 9.000.000 Rp, hết nợ. Ngoài ra xoá mềm 1 lịch trùng 28/12 11:00 (lịch `6a804a00`), khách còn lịch 14:00.
- **File ảnh hưởng:** không có (chỉ dữ liệu; có trong `card_audit`, `clinic_appointment_logs`)
- **Còn dở / ghi chú:** bản cũ của thẻ ở `~/lavian-backup/upgrade-CB0331-20261228.json`. 2 khoản thu sau chưa có ảnh hoá đơn. Tour Nano Lip 27/12 chưa Master nào nhận.

### 2026-12-28 — Sửa 2 thẻ theo hoá đơn: ALIS0043, CB0051 (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** chủ dự án duyệt sau khi xem ảnh hoá đơn. ALIS0043: khoản thu gõ nhầm 5 Rp ngày 27/12 thành 5.300.000 Rp ngày 09/12/2026 13:21 (theo biên lai), thẻ hết nợ. CB0051: thêm dòng Collagen Stem Cell 500.000 Rp (Upsale, đứng tên Sales của thẻ, ngày 10/12) cho khoản tiền mặt 500.000 Rp đã có; còn nợ 2.750.000 Rp, khớp sheet.
- **File ảnh hưởng:** không có (chỉ dữ liệu; có trong `card_audit`)
- **Còn dở / ghi chú:** bản cũ ở `~/lavian-backup/bill-ALIS0043-CB0051-20261228.json`. BIBIR0096 đúng như hoá đơn. ALIS0176: USA Ink 1.000.000 Rp chưa có biên lai, chờ nhân viên.

### 2026-12-28 — Thêm 1.500.000 Rp ở thẻ ALIS0095 (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** chủ dự án duyệt. Khách nâng từ Hairstroke 6D (2.500.000) lên Hairstroke 9D (4.000.000) ngày 11/12. Đổi dịch vụ và giá ngay trên dòng cũ, đổi dịch vụ của tour theo, thêm khoản thu 1.500.000 Rp (`card`, 11/12/2026 17:00 giờ VN, giờ là ước chừng).
- **File ảnh hưởng:** không có (chỉ dữ liệu; có trong `card_audit`)
- **Còn dở / ghi chú:** không ghi Upsale được vì `treatment_card_items_group_guard` chặn 2 dịch vụ cùng nhóm mày trên 1 thẻ. Doanh số và hoa hồng cả thẻ tính cho Sales trên lịch, Sales thu phần nâng cấp chỉ có tên ở ghi chú khoản thu. `created_by` của khoản thu để trống, chưa có ảnh hoá đơn. Bản cũ ở `~/lavian-backup/upsale-ALIS0095-20261228.json`.

### 2026-12-28 — Ghi hoàn 4.000.000 Rp ở thẻ ALIS0148 (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** chủ dự án duyệt. Nhân viên đã void trên máy BCA ngày 16/12 nhưng chưa ghi vào CRM. Đặt `refunded_at` = 16/12/2026 17:00 (giờ VN, giờ là ước chừng), cách hoàn `card`, xoá mềm 1 tour chưa ai nhận, giống RPC `refund_treatment_card`.
- **File ảnh hưởng:** không có (chỉ dữ liệu; có trong `card_audit`)
- **Còn dở / ghi chú:** bản cũ ở `~/lavian-backup/refund-ALIS0148-20261228.json`. `refunded_by` để trống vì ghi bằng SQL. Lịch 16/12 giữ Đã đến.

### 2026-12-28 — Huỷ 3 thẻ nhập trùng (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** nhân viên và chủ dự án xác nhận trùng; ảnh biên lai và ảnh tour của từng cặp đã thu tiền là cùng một lần. Huỷ ALIS0218 (giữ ALIS0199), ALIS0201 (giữ ALIS0200), ALIS0286 chưa thu (giữ ALIS0287). Xoá 3 khoản thu trùng (12.000.000 Rp), xoá mềm 3 tour và 3 lịch dư; ALIS0287 chuyển sang lịch 16:00. Các thẻ này không còn chờ duyệt.
- **File ảnh hưởng:** không có (chỉ dữ liệu; có trong `card_audit`, `clinic_appointment_logs`)
- **Còn dở / ghi chú:** bản cũ ở `~/lavian-backup/dup-cards-20261228.json`. Hoá đơn của ALIS0200 có tick Vietnam Ink (0 Rp), dòng này trước chỉ có ở thẻ đã huỷ, chưa thêm vào ALIS0200. `checks/money.sql` chạy sau khi sửa: không có dòng nào của các thẻ này; còn 2 mục khác 0 chưa xem: mục 6 (tour nhiều hơn số lần đã mua) ALIS0190, ALIS0168, ALIS0153, SH01747 và mục 9 (17 cặp nghi trùng thẻ sheet).

### 2026-12-28 — Sửa 112 lịch hẹn tháng 12 theo nhân viên xác nhận (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** đối chiếu sheet tháng 12 với CRM, nhân viên trả lời từng lịch, chủ dự án duyệt. 66 lịch Chưa đến → Đổi lịch (giữ ngày cũ), 13 → Đã đến, 4 → Đã huỷ, 4 lịch sửa ngày, 22 lịch dư đặt `deleted_at`, tạo 3 lịch Đã đến. 2 khách sheet đang ẩn thành khách CRM (bỏ `sheet_ref`). Tính lại bằng `buildSalesReport`, 01–24/12: khách đến 267 → 282, Không mua 95 → 37, tỉ lệ chốt 71,9% → 84,1%, lịch quá ngày còn Chưa đến 134 → 33. Thẻ và tiền không đổi.
- **File ảnh hưởng:** không có (chỉ dữ liệu `clinic_appointments`, `customers`)
- **Còn dở / ghi chú:** bản cũ của các lịch và khách ở `~/lavian-backup/appts-20261228.json`. Trigger đã gửi 98 thông báo trong CRM; không gửi ShowUp sang Meta. Chờ nhân viên: 28 lịch Đã đến không mua thiếu lý do, 19 lịch trả lời chưa rõ. Khách cũ đến dặm / trả nốt vẫn chưa nhập CRM (362 lượt 01–24/12).

### 2026-12-27 — Viết tắt nhãn dài ở bản tiếng Việt (openspec unify-metric-labels)
- **Thay đổi:** nhãn ô số và cột bảng ở Quản lý bán hàng, Marketing và các trang báo cáo: "Chi tiêu" thành "C.Tiêu", "Trung bình đơn" thành "AOV", "Khách" thành "KH", "Giá trị thẻ bán" thành "G.Trị thẻ bán", "Công nợ hiện tại" thành "C.Nợ hiện tại", "Tổng thực thu" thành "Thực thu". Chỉ đổi chữ, không đổi cách tính; tiếng Anh và Indonesia giữ nguyên.
- **File ảnh hưởng:** `messages/vi.json`, `lib/assistant-{knowledge,data}.ts`, `openspec/changes/unify-metric-labels/`
- **Còn dở / ghi chú:** nhãn mới của cùng số liệu dùng lại đúng các chữ viết tắt này. Chưa xem trên trình duyệt. Không có migration.

### 2026-12-27 — Quản lý bán hàng: cột Nhân sự mỗi người 1 hàng
- **Thay đổi:** Telesales, Sales, Master trong cột Nhân sự xếp dọc, mỗi người 1 hàng (trước đứng cạnh nhau). Cột hẹp lại từ 300 còn 180px, bảng cuộn ngang ít hơn.
- **File ảnh hưởng:** `components/appointments/appointments-manager.tsx`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-27 — Bộ phận kiêm nhiệm: một người có quyền của 2 bộ phận (openspec extra-department)
- **Thay đổi:** hồ sơ nhân viên thêm `extra_department`; quyền gộp ở `lib/auth.ts` và `has_permission`. Trang Người dùng chọn Kiêm nhiệm trong drawer sửa, cột Bộ phận hiện cả hai. Hiện chỉ cho kiêm Chăm sóc khách hàng (`EXTRA_DEPARTMENTS`), vì các bộ phận khác còn luật riêng theo `department`.
- **File ảnh hưởng:** `supabase/migrations/20261227150000_extra_department.sql`, `types/user.ts`, `lib/{auth,menu,assistant,assistant-knowledge}.ts` (+ test), `app/(app)/users/`, `components/users/users-manager.tsx`, `messages/*.json`, `openspec/changes/extra-department/`
- **Còn dở / ghi chú:** migration ĐÃ chạy trên DB thật 27/12 và đã gán kiêm nhiệm CSKH cho 1 Telesales. Telesales đã có sẵn mọi quyền CSKH nên gán kiêm nhiệm cho Telesales chỉ thêm tài liệu của CSKH. Chưa xem trên trình duyệt.

### 2026-12-27 — Quản lý bán hàng: 8 ô số trên 1 hàng, Doanh thu kèm Upsale, Thực thu kèm Phải thu (openspec sales-management-stats)
- **Thay đổi:** ô số xếp 1 hàng ở máy tính và iPad để ngang (trước 2 hàng 5 + 4). "Giá trị dịch vụ" đổi tên thành "Doanh thu", có dòng nhỏ Upsale (dịch vụ bán thêm vào thẻ của các lịch đang lọc, bỏ phần đã hoàn). Bỏ ô "Còn phải thu", thành dòng nhỏ "Phải thu" ở ô Tổng thực thu. Cách tính các số cũ giữ nguyên.
- **File ảnh hưởng:** `components/appointments/appointments-manager.tsx`, `lib/{cards,appointments,sales-report,assistant-knowledge}.ts` (`upsaleItems` dùng chung với Báo cáo Sales), `messages/*.json`, `openspec/changes/sales-management-stats/`
- **Còn dở / ghi chú:** đã đo bằng trang thử với CSS thật; chưa xem trên trang thật với dữ liệu thật. Phải thu và Upsale không có mũi tên so kỳ trước. Không có migration.

### 2026-12-27 — Trang báo cáo gọn ở màn 14 inch và iPad (openspec report-compact-14inch)
- **Thay đổi:** cửa sổ rộng 768 đến 1599px: 5 trang báo cáo (Báo cáo, Telesales, Sales, Master, SMAX) dùng chữ nhỏ hơn (nội dung 11px, cảm ứng 12px, số lớn 16px), ô số bớt lề. 16 ô ở `/reports` còn 2 hàng ở màn 14 inch và iPad để ngang; 3 báo cáo bộ phận giữ 2 hàng cả khi iPad để dọc. Ô hẹp mà số tiền dài thì viết gọn, rê chuột thấy số đầy đủ.
- **File ảnh hưởng:** `app/globals.css` (`.report-page`, biến thể `compact:`), `components/common/stat-card.tsx`, `components/reports/{reports,telesales-report,sales-report,master-report}-view.tsx`, 5 file `page.tsx`, `openspec/changes/report-compact-14inch/`
- **Còn dở / ghi chú:** đã đo ô số bằng trang thử với CSS thật; chưa xem trên trang thật với dữ liệu thật. Trang báo cáo mới phải đặt `<Page className="report-page">`. `/reports` trên iPad để dọc và iPad nhỏ để ngang khi mở menu vẫn 4 hàng. `npm run dev` trên máy này bị sập vì hết RAM (Turbopack sinh hơn 1.500 tiến trình node), chưa sửa. Không có migration.

### 2026-12-26 — Bảng Telesales: cột Data, Khách đến / Data có cả số, số 0 hiện "-" (openspec telesales-data-column)
- **Thay đổi:** "Khách SMAX (khách mới)" đổi thành "Data"; "Khách đến / Tiềm năng" đổi thành "Khách đến / Data", hiện số khách đến kèm phần trăm ("30 - 11%"). Mọi số 0 trong bảng nhân viên hiện "-". Cách tính giữ nguyên. Áp dụng ở `/reports` và `/reports/telesales`.
- **File ảnh hưởng:** `components/reports/telesales-report-view.tsx`, `messages/*.json`, `lib/{telesales-report,assistant-knowledge}.ts`, `openspec/changes/telesales-data-column/`
- **Còn dở / ghi chú:** riêng bảng này dùng lại chữ "Data" (chủ dự án yêu cầu); các trang khác vẫn là "Tiềm năng", là số khách tạo trong CRM. Chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Phần trăm làm tròn lên số nguyên (openspec percent-round-up)
- **Thay đổi:** mọi phần trăm trên màn hình hiện số nguyên, luôn làm tròn lên (12,1% thành 13%), dùng chung `formatPct`. Gồm các trang báo cáo, Báo cáo SMAX, Quản lý bán hàng, Marketing, Phân tích khách tiềm năng và Trợ lý CRM. Sắp xếp vẫn theo số thật.
- **File ảnh hưởng:** `lib/percent.ts` (+ test), `lib/assistant-{data,knowledge}.ts`, `components/{reports,marketing,customers,layout}/`, `openspec/changes/percent-round-up/`
- **Còn dở / ghi chú:** giữ nguyên tiền viết gọn (200,56 Tr), Hoa hồng 0,5%, nửa ngày nghỉ và phần trăm đã thu ở hồ sơ khách. Phần trăm mới thêm sau này phải dùng `formatPct`. Chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Trang Báo cáo: bảng Sales có lại Hoa hồng 0,5%, bỏ dòng Chưa gán (openspec department-reports)
- **Thay đổi:** bảng Sales ở `/reports` hiện lại cột Hoa hồng 0,5% (tiền thực thu x 0,5%), cùng cột và cách tính với Báo cáo Sales. Bảng Master giữ nguyên, không có Công tour và Chưa xác nhận. Bảng Theo từng Sales (cả ở Báo cáo Sales) bỏ dòng "Chưa gán"; dòng Tổng vẫn gồm phần chưa gán nên có thể cao hơn các dòng cộng lại.
- **File ảnh hưởng:** `components/reports/{sales-report-view,reports-view}.tsx`, `lib/assistant-knowledge.ts`, `openspec/changes/department-reports/proposal.md`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Trang Báo cáo mở ra ở Hôm nay (openspec report-trend-compare)
- **Thay đổi:** ô ngày đầu trang `/reports` mặc định Hôm nay (trước là 7 ngày); biểu đồ Theo ngày vẫn mở sẵn tab 7 ngày.
- **File ảnh hưởng:** `components/reports/reports-view.tsx`, `lib/assistant-knowledge.ts`, `openspec/changes/report-trend-compare/proposal.md`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Bảng Telesales: thêm Khách Follow-up, đổi mẫu số tỉ lệ (openspec telesales-data-column)
- **Thay đổi:** cột Khách SMAX đổi tên "Khách SMAX (khách mới)"; thêm cột Khách Follow-up = khách cũ có tin nhắn hoặc gắn tag trong kỳ (= cột Khách cũ ở Báo cáo SMAX). Tổng Booking và Đến trong ngày có thêm tỉ lệ / khách mới; Booking cũ chia khách Follow-up (trước chia khách mới). Khách đến / Booking, Khách đến / Tiềm năng, Voucher giữ nguyên (chủ dự án chốt). Áp dụng ở `/reports` và `/reports/telesales`. Hai số khách lấy từ một lượt `fetchInboxReport`, bỏ `fetchStaffData`.
- **File ảnh hưởng:** `app/api/telesales-data/route.ts`, `lib/{smax-inbox,smax-threads,telesales-report,assistant-knowledge}.ts` (+ test), `components/reports/telesales-report-view.tsx`, `messages/*.json`, `openspec/changes/telesales-data-column/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. SMAX đo từ máy: 7 ngày 2,9 giây (trước ~1 giây vì chỉ tải khách mới), chưa đo trên Vercel. Follow-up tính theo tin nhắn mới nhất nên xem lại kỳ đã qua thì thấp dần, tỉ lệ Booking cũ của kỳ đó cao lên. Không có migration.

### 2026-12-26 — Trang Báo cáo: xếp hạng Sales và Master (openspec department-reports)
- **Thay đổi:** bảng Sales và Master ở `/reports` có hạng cạnh tên như bảng Telesales (huy hiệu cho hạng 1–3). Sales theo giá trị thẻ, Master theo số tour; bằng nhau thì cùng hạng, số 0 và dòng chưa có Sales thì không xếp. Hàm tính hạng dùng chung `rankOf`.
- **File ảnh hưởng:** `components/reports/{rank-badge,sales-report-view,master-report-view,telesales-report-view}.tsx`, `lib/{reports,telesales-report,assistant-knowledge}.ts` (+ test), `openspec/changes/department-reports/proposal.md`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Trang Báo cáo: Chi tiết từng ngày xuống cuối trang
- **Thay đổi:** bảng Chi tiết từng ngày (cả máy tính và điện thoại) chuyển xuống dưới các bảng Telesales, Sales, Master. Nội dung bảng giữ nguyên.
- **File ảnh hưởng:** `components/reports/reports-view.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Trang Báo cáo: biểu đồ Theo ngày mặc định Tiềm năng, Booking, Đã đến (openspec report-trend-compare)
- **Thay đổi:** mở trang thì biểu đồ Theo ngày chọn sẵn 3 chỉ số Tiềm năng, Booking, Đã đến (trước là Tin nhắn, Booking). Kỳ mở trang vẫn là 7 ngày như cũ; đổi ô ngày đầu trang thì biểu đồ vẫn theo ô đó.
- **File ảnh hưởng:** `components/reports/trend-section.tsx`, `lib/assistant-knowledge.ts`, `openspec/changes/report-trend-compare/proposal.md`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Phễu chuyển đổi: chữ trắng ở mọi tầng
- **Thay đổi:** chữ trên phễu luôn trắng (trước tự chọn đen/trắng theo nền). Nền các tầng đậm hơn: tầng đầu tím đậm, nhạt dần về màu chính ở đáy, để chữ trắng đọc được. Áp dụng cho cả trang Báo cáo và Báo cáo Telesales.
- **File ảnh hưởng:** `components/reports/telesales-charts.tsx`
- **Còn dở / ghi chú:** không

### 2026-12-26 — Xoá mềm 13 lịch hẹn trùng (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** 5 khách có 2 lịch (4 khách cùng ngày, 1 khách khác ngày): giữ lịch đã gắn thẻ, đặt `deleted_at` cho lịch không có thẻ. Id lịch đã xoá bắt đầu bằng `d53184b3`, `074404b4`, `d394c05f`, `7915c701`, `f223e4b8`. Đợt 2: thêm 8 lịch Chưa đến, không thẻ, cùng ngày với lịch đã có thẻ: `d46e8c5e`, `7590864c`, `490c539d`, `7d2158a3`, `dc5d897b`, `59baf56e`, `3f768d21`, `df652870`.
- **File ảnh hưởng:** không có (chỉ dữ liệu `clinic_appointments`)
- **Còn dở / ghi chú:** khôi phục bằng cách đặt `deleted_at` về null. Trigger đã gửi thông báo "huỷ lịch" trong CRM cho nhân viên phụ trách. Các nhóm lịch cùng khách cùng ngày còn lại cần nhân viên xác nhận giữ lịch nào.

### 2026-12-26 — Trang Báo cáo: phần trăm lên cạnh số cho gọn (openspec report-department-stats)
- **Thay đổi:** ô số có tỉ lệ (Tiềm năng, Booking, Booking có cọc, Khách mua, Hủy / Đổi lịch, Không đến) đưa phần trăm lên cạnh số; chỉ số phụ và mũi tên tăng giảm chung một dòng. Ô hẹp thì tự xuống dòng.
- **File ảnh hưởng:** `components/reports/reports-view.tsx`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Báo cáo Sales: khách có hẹn chưa có thẻ là Không mua (openspec sales-no-purchase-rate)
- **Thay đổi:** Không mua gồm cả khách có hẹn mà chưa có thẻ, kể cả lịch còn Chưa đến; trừ khách có cọc, lịch hôm nay và hôm qua, khách đã mua thẻ. Tỉ lệ chốt = Số thẻ / (Khách đến + khách không mua còn Chưa đến). Tính bằng SQL trên DB thật, 01–26/12: Không mua 2 → 97, tỉ lệ chốt 94,2% → 72,7%.
- **File ảnh hưởng:** `lib/{sales-report,kpi,assistant-data,assistant-knowledge}.ts`, `app/(app)/cards/report/actions.ts`, `components/reports/sales-report-view.tsx`, `messages/*.json`, `openspec/changes/sales-no-purchase-rate/`
- **Còn dở / ghi chú:** không sửa trạng thái lịch. 86 khách nằm ở dòng Chưa gán vì lịch chưa có Sales. Trợ lý CRM không thấy thẻ sheet cũ nên số Không mua có thể cao hơn trang vài khách. Chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Tiền theo ngôn ngữ ở mọi trang (openspec money-by-locale)
- **Thay đổi:** chọn tiếng Việt thì mọi số tiền chỉ xem hiện VND, id / en hiện Rupiah (trước đây chỉ trang Báo cáo). Thông báo và trợ lý CRM theo cùng luật. Ô nhập tiền vẫn là Rupiah, có chữ "Rp" trong ô; giao diện tiếng Việt hiện công nợ Rupiah cạnh ô thu tiền và ô chi hoa hồng giới thiệu.
- **File ảnh hưởng:** `hooks/use-money.ts`, `lib/{currency,notifications,assistant-data,assistant-knowledge}.ts`, `components/common/{money-input,fit-money}.tsx`, `components/{appointments,cards,customers,referrals,reports,services,tour,upsells,vouchers,layout}/`, `messages/*.json`, `openspec/changes/money-by-locale/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Thẻ in, phiếu tour, Excel, ảnh voucher vẫn Rupiah; trang Marketing vẫn là tiền gốc của tài khoản quảng cáo. Không có migration.

### 2026-12-26 — Trang Báo cáo: ô số theo bộ phận (openspec report-department-stats)
- **Thay đổi:** 16 ô, mỗi hàng 5 + 3, nhận bộ phận bằng màu biểu tượng (Telesales xanh dương, Marketing tím, Sales xanh lá). Thêm Hủy / Đổi lịch, Không đến, Thực thu, chi tiêu mỗi Booking / khách đến / khách mua. **Doanh thu nay là giá trị thẻ bán trong kỳ**, tiền thu được là Thực thu; %Ads và Trung bình đơn tính theo Doanh thu mới, trợ lý CRM trả lời cùng cách. Đặt cọc thành Booking có cọc.
- **File ảnh hưởng:** `components/reports/{reports-view,trend-section}.tsx` (`STATS`, `TEAMS`), `app/(app)/reports/actions.ts`, `lib/{reports,kpi,assistant-data,assistant-knowledge}.ts`, `messages/*.json`, `openspec/changes/report-department-stats/`
- **Còn dở / ghi chú:** đã xem bằng trang mẫu với số giả, chưa xem trang thật. Không đến gồm cả lịch khách đã đến mà chưa ai đổi trạng thái (tháng 12 tới nay khoảng 150 lịch Chưa đến đã qua ngày). Không có migration.

### 2026-12-26 — Trang Báo cáo: bỏ cột Hoa hồng, Công tour, Chưa xác nhận (openspec department-reports)
- **Thay đổi:** bảng Sales ở trang Báo cáo bỏ cột Hoa hồng 0,5%, tiêu đề đổi thành "Theo từng Sales"; bảng Master bỏ cột Công tour và Chưa xác nhận. Báo cáo Sales và Báo cáo Master vẫn đủ cột. Cách tính không đổi.
- **File ảnh hưởng:** `components/reports/{reports-view,sales-report-view,master-report-view}.tsx` (`brief`), `messages/*.json` (bỏ `reports.salesCommission`, `reports.commission`), `lib/assistant-knowledge.ts`, `openspec/changes/department-reports/proposal.md`
- **Còn dở / ghi chú:** đã xem bằng trang mẫu với số giả, chưa xem trang thật. Không có migration.

### 2026-12-26 — Trang Báo cáo: kỳ dài thì phễu và biểu đồ tròn thu nhỏ (openspec report-trend-compare)
- **Thay đổi:** biểu đồ Theo ngày dài hơn 14 ngày (30 ngày, trọn tháng) thì trên máy tính hai thẻ bên thu hẹp (3-6-3 thành 2-8-2), vòng tròn nhỏ hơn, cột rộng ra nên màn hình lớn vẫn đủ chỗ in số. Kỳ ngắn, máy tính bảng, điện thoại giữ như cũ.
- **File ảnh hưởng:** `components/reports/{reports-view,report-breakdown,donut}.tsx`, `lib/assistant-knowledge.ts`, `openspec/changes/report-trend-compare/`
- **Còn dở / ghi chú:** đổi mức 14 ngày ở `WIDE_TREND_DAYS`. Đã xem bằng trang mẫu với số giả ở 1.980px và 1.300px, chưa xem trang thật. Không có migration.

### 2026-12-26 — Trang Báo cáo: phễu lấy Tin nhắn làm gốc (openspec report-message-rates)
- **Thay đổi:** tỉ lệ mọi bước trong phễu chia cho Tin nhắn (trước chia bước liền trước), khớp với tỉ lệ ở ô số và phễu Telesales. Tỉ lệ chốt ở ô Mua vẫn là Mua / Đã đến.
- **File ảnh hưởng:** `components/reports/reports-view.tsx`, `messages/*.json` (`reports.funnelNote`), `lib/assistant-knowledge.ts`, `openspec/changes/report-message-rates/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Trang Báo cáo: số trên cột luôn hiện khi đủ chỗ, trả lại tab tháng (openspec report-trend-compare)
- **Thay đổi:** trước đây quá 14 cột là ẩn hết số (7 ngày × 3 chỉ số = 21 cột). Nay đo bề rộng thật: đủ chỗ thì số nằm ngang, hẹp thì xoay dọc, quá hẹp mới ẩn. Có lại tab Tháng này, Tháng trước; tab 30 ngày vẫn bỏ. Khung chú thích khi rê chuột không còn che số.
- **File ảnh hưởng:** `components/reports/trend-section.tsx`, `lib/assistant-knowledge.ts`, `openspec/changes/report-trend-compare/`
- **Còn dở / ghi chú:** đã xem bằng trang mẫu với số giả. Không có migration.

### 2026-12-26 — Trang Báo cáo: đầu biểu đồ Theo ngày gọn 1 hàng (openspec report-trend-compare)
- **Thay đổi:** hàng nút chỉ số đổi thành ô chọn có nhãn màu (1 đến 3 chỉ số), nằm cùng hàng với tiêu đề và tab kỳ. Bỏ tab 30 ngày, Tháng này, Tháng trước; kỳ dài thì đổi ô ngày của trang. Khung hẹp thì tab kỳ thành ô chọn, điện thoại 2 hàng.
- **File ảnh hưởng:** `components/reports/trend-section.tsx`, `messages/*.json` (`reports.trendCompare`), `lib/assistant-knowledge.ts`, `openspec/changes/report-trend-compare/`
- **Còn dở / ghi chú:** đã xem bằng trang mẫu dùng component và CSS thật với số giả, chưa xem trang thật. Không có migration.

### 2026-12-26 — Quản lý bán hàng: bỏ hết tỉ lệ cạnh số (openspec sales-management-stats)
- **Thay đổi:** ô Khách mua, Hủy / Đổi lịch, Chưa đến, Tổng thực thu, Còn phải thu chỉ hiện số ("8" thay cho "8 - 25%"). Mũi tên so với kỳ trước giữ nguyên.
- **File ảnh hưởng:** `components/appointments/appointments-manager.tsx`, `components/common/fit-rupiah.tsx` (bỏ `share`), `lib/assistant-knowledge.ts`, `openspec/changes/sales-management-stats/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Trang Báo cáo: biểu đồ Theo ngày có tab kỳ riêng, so sánh nhiều chỉ số (openspec report-trend-compare)
- **Thay đổi:** biểu đồ có tab Hôm nay, Hôm qua, Tuần này… riêng, không đổi ô số, phễu, bảng. Trang lọc 1 ngày thì biểu đồ hiện 7 ngày kết thúc ở ngày đó. Chọn 1 đến 3 chỉ số, cột đứng cạnh nhau (mặc định Tin nhắn, Booking); chỉ số tiền vẽ ở khung riêng.
- **File ảnh hưởng:** `components/reports/trend-section.tsx` (mới), `components/reports/reports-view.tsx`, `app/(app)/reports/actions.ts` (`loadDaily`, `getTrend`), `lib/reports.ts` (`trendRange`, + test), `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/report-trend-compare/`
- **Còn dở / ghi chú:** đã xem bố cục (máy tính, điện thoại, nền tối) bằng trang mẫu dùng component và CSS thật với số giả, chưa xem trang thật. Tab Hôm nay, Hôm qua là 1 nhóm cột, chưa chia theo giờ. Không có migration.

### 2026-12-26 — Trang Báo cáo: gộp Chi tiêu / Tin nhắn vào ô Tin nhắn, %Ads vào ô Doanh thu (openspec report-message-rates)
- **Thay đổi:** ô Tin nhắn hiện "1.396 - 48.913 ₫ / tin nhắn", ô Doanh thu hiện "632.160.000 ₫ - 10,8% Ads"; dòng dưới có mũi tên của cả hai số. Doanh thu đứng trước Trung bình đơn. Còn 5 + 5 ô; vùng nội dung hẹp hơn 900px thì 2 ô mỗi hàng. Bảng Chi tiết từng ngày giữ 2 cột.
- **File ảnh hưởng:** `components/reports/reports-view.tsx` (`SUB_METRIC`, `deltaOf`), `messages/*.json` (`reports.hint.perMessage`, `ads`), `lib/assistant-knowledge.ts`, `openspec/changes/report-message-rates/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Trang Báo cáo: bỏ ô Chi tiêu / Tiềm năng (openspec report-message-rates)
- **Thay đổi:** bỏ hẳn chỉ số `costPerData`. Hàng trên còn 7 ô, hàng dưới 5 ô. Vùng nội dung hẹp hơn 1.200px thì 4 ô mỗi hàng, điện thoại 2 ô.
- **File ảnh hưởng:** `components/reports/reports-view.tsx`, `lib/reports.ts` (+ test), `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/{report-message-rates,unify-metric-labels}/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Quản lý bán hàng: tạm bỏ tỉ lệ ở ô Khách đã đến (openspec sales-management-stats)
- **Thay đổi:** ô Khách đã đến chỉ hiện số ("9" thay cho "9 - 29%"). Các ô khác giữ tỉ lệ.
- **File ảnh hưởng:** `components/appointments/appointments-manager.tsx`, `lib/assistant-knowledge.ts`, `openspec/changes/sales-management-stats/proposal.md`
- **Còn dở / ghi chú:** bỏ tạm; bật lại bằng `ofTotal(stats.arrived)`. Chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Voucher theo thẻ, truy ra Telesales (openspec voucher-by-telesales)
- **Thay đổi:** bảng Hoa hồng Sales: cuối bảng là Đã thu, Công nợ, Voucher, Hoa hồng. Bảng Hiệu suất nhân viên Telesales thêm cột Voucher (tiền đã giảm, số thẻ): thẻ chưa huỷ tạo trong kỳ, tính cho Telesales trên lịch của thẻ (`clinic_appointments.staff_id`), không theo người tạo mã. Thiếu quyền `cards.view` / `reports.view` thì ẩn cột.
- **File ảnh hưởng:** `lib/telesales-report.ts` (+ test), `app/(app)/reports/telesales/actions.ts`, `components/reports/{count-share,telesales-report-view,sales-report-view,reports-view}.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/voucher-by-telesales/`
- **Còn dở / ghi chú:** 2 trên 84 thẻ có voucher thuộc lịch chưa gán Telesales nên không tính cho ai. Chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Trang Báo cáo: ô tiền lên một hàng, thêm ô Đến trong ngày (openspec report-message-rates)
- **Thay đổi:** hàng trên 8 ô: Chi tiêu, Tin nhắn, Chi tiêu / Tin nhắn, Tiềm năng, Chi tiêu / Tiềm năng, Trung bình đơn, Doanh thu, %Ads. Hàng dưới 5 ô: Booking, Đặt cọc, Đã đến, Đến trong ngày (mới, đặt và đến cùng ngày), Mua. Vùng nội dung hẹp hơn 1.360px thì 4 + 4 + 5 ô, điện thoại 2 ô. Thứ tự cột bảng ngày giữ nguyên.
- **File ảnh hưởng:** `components/reports/reports-view.tsx` (`MONEY_ROW`, `VISIT_ROW`), `lib/reports.ts` (+ test), `app/(app)/reports/actions.ts`, `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/report-message-rates/`
- **Còn dở / ghi chú:** đã xem bố cục bằng trang mẫu dùng CSS thật, chưa xem trang thật. Không có migration.

### 2026-12-26 — Bảng Telesales ẩn nhân viên có số quá nhỏ (openspec hide-idle-telesales-staff)
- **Thay đổi:** ẩn người mà Khách SMAX, Booking và lịch hẹn đều dưới 5% của người cao nhất (ví dụ 1 khách so với 393), vì 1 trên 1 hiện thành 100%. Dòng Tổng vẫn tính đủ nên có thể lớn hơn tổng các dòng đang hiện.
- **File ảnh hưởng:** `lib/telesales-report.ts` (+ test), `components/reports/telesales-report-view.tsx`, `lib/assistant-knowledge.ts`, `openspec/changes/hide-idle-telesales-staff/`
- **Còn dở / ghi chú:** đổi mức 5% ở `TINY_SHARE`. Chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Một tên cho mỗi số liệu: Tiềm năng, Trung bình đơn (openspec unify-metric-labels)
- **Thay đổi:** "Data" thành "Tiềm năng" ở trang Khách hàng, Báo cáo và bảng Telesales, vì người xem tưởng Data là có SĐT; biểu tượng điện thoại đổi thành người. "TB / khách mua" ở Báo cáo Sales thành "Trung bình đơn". Cách tính giữ nguyên.
- **File ảnh hưởng:** `messages/*.json`, `components/reports/reports-view.tsx`, `components/customers/customer-pipeline.tsx`, `lib/assistant-{knowledge,data}.ts`, `openspec/changes/unify-metric-labels/`
- **Còn dở / ghi chú:** nhãn mới viết "Tiềm năng", không viết "Data". Số này gồm mọi khách tạo trong kỳ, khác trạng thái khách "Tiềm năng". "Khách đến / Tiềm năng" chia cột Khách SMAX. Trung bình đơn: Báo cáo chia số thẻ, Báo cáo Sales chia số khách mua, Quản lý bán hàng chia số lịch đã bán thẻ. Chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Có Booking là AI tự quét hội thoại WA + IG (openspec booking-auto-scan)
- **Thay đổi:** tạo Booking ở form SMAX hoặc trong CRM thì AI tự đọc hội thoại, lưu tóm tắt, điền Chân dung nhanh (chạy nền, `scanBookedCustomer`). Đọc hội thoại đang gắn và mọi kênh WA, IG cùng SĐT, 30 tin mỗi kênh; nút Tóm tắt bằng AI cũng vậy. Khách chưa nhắn gì hoặc không có tin mới thì không gọi AI.
- **File ảnh hưởng:** `lib/chat-summary.ts`, `app/(app)/appointments/actions.ts`, `app/(app)/customers/customer-360-actions.ts`, `app/lead-form/actions.ts`, `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/booking-auto-scan/`
- **Còn dở / ghi chú:** chủ dự án chốt chỉ quét Booking mới; 553 khách có lịch từ trước không quét hàng loạt, cần thì bấm Tóm tắt bằng AI ở từng khách. Chưa thử tạo Booking thật. Không có migration.

### 2026-12-26 — Quản lý bán hàng: ô Khách mua, Trung bình đơn, tỉ lệ cạnh số (openspec sales-management-stats)
- **Thay đổi:** tỉ lệ hiện cạnh số, làm tròn ("5 - 19%"), bỏ dòng "18,5% của Tổng khách hàng". Thêm Khách mua = lịch đã bán thẻ, Trung bình đơn = Giá trị dịch vụ / Khách mua. Máy tính xếp 2 hàng: 5 ô khách, 4 ô tiền.
- **File ảnh hưởng:** `components/appointments/appointments-manager.tsx`, `components/common/fit-rupiah.tsx`, `lib/appointments.ts` (+ test), `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/sales-management-stats/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Lý do chưa Booking: bỏ khách đã có lịch hẹn (openspec potential-reason-check)
- **Thay đổi:** tab Lý do chưa Booking không hiện và không quét khách có lịch hẹn CRM chưa huỷ, kể cả lịch đã qua ngày còn Chưa đến (`notBooked`, dùng chung cho danh sách và API). Lịch đã huỷ thì khách vẫn hiện. Khách có lịch sau lúc mở trang: không gửi AI, báo tải lại trang. Lúc sửa: 270 còn 268 khách. Tab Danh sách giữ nguyên. Nhóm Cần Booking ngay: AI trả thêm ngày khách chốt (`day`), ngày đã qua thì máy chuyển sang "Đã huỷ, dời hoặc qua ngày, chưa hẹn lại".
- **File ảnh hưởng:** `lib/potential-check.ts` (+ test), `lib/potential-check-server.ts`, `app/api/potential-check/route.ts`, `app/(app)/customers/potential/analysis/page.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/potential-reason-check/`
- **Còn dở / ghi chú:** thử AI với 20 khách thật, không ghi DB: cả 4 khách qua ngày rời nhóm, 4 khách còn đúng được giữ. Kết quả cũ trong DB chỉ đổi khi bấm phân tích lại. Chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Bảng Telesales theo Booking, đổi chữ "đặt lịch" thành "Booking" (openspec telesales-booking-labels)
- **Thay đổi:** bảng Hiệu suất nhân viên Telesales: "Tổng Booking", "Booking mới / cũ"; "Đã đến" thành "Khách đến / Booking", tỉ lệ chia Tổng Booking (trước chia lịch có ngày hẹn trong kỳ); thêm cột "Khách đến / Data" (chia Khách SMAX); Đến trong ngày bỏ tỉ lệ. Bản tiếng Việt đổi mọi chữ "đặt lịch" thành "Booking", gồm menu và trạng thái khách "Đã Booking". "Lịch hẹn", "Đổi lịch" giữ nguyên.
- **File ảnh hưởng:** `components/reports/telesales-report-view.tsx`, `lib/{telesales-report,customer-options}.ts` (+ test), `messages/*.json`, `lib/assistant-{knowledge,data}.ts`, `openspec/changes/telesales-booking-labels/`
- **Còn dở / ghi chú:** nhãn mới viết "Booking", không viết "đặt lịch". Tỉ lệ có thể hơn 100% ở kỳ ngắn. Chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Báo cáo: ô %Ads, Đặt lịch trước Đặt cọc, tỉ lệ Lượt đặt lịch cũ (openspec report-message-rates)
- **Thay đổi:** `/reports` thêm ô %Ads = Chi tiêu / Doanh thu (cuối hàng quảng cáo), ô số xếp 6 + 6; Đặt lịch đứng trước Đặt cọc ở ô số, bảng ngày và biểu đồ. Bảng Telesales: Lượt đặt lịch cũ kèm tỉ lệ / Khách SMAX, chủ dự án chọn cùng số chia với lượt mới.
- **File ảnh hưởng:** `lib/{reports,telesales-report}.ts` (+ test), `components/reports/{reports-view,telesales-report-view}.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/report-message-rates/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-26 — Thời tiết trên header chia Sáng / Chiều (openspec clinic-weather)
- **Thay đổi:** Nút thời tiết hiện 2 buổi của hôm nay: Sáng (08:00–12:00) và Chiều (12:00–20:00), mỗi buổi 1 icon và nhiệt độ cao nhất; điện thoại xếp 2 dòng. Bảng chi tiết (Hôm nay / Ngày mai) cũng chỉ 2 buổi đó, bỏ mốc 3 giờ, giờ có mưa và hình ban đêm. Thời tiết của buổi = mốc xấu nhất.
- **File ảnh hưởng:** `lib/weather.ts` (+ test), `app/api/weather/route.ts`, `components/layout/{weather-art,weather-button}.tsx`, `app/globals.css`, `messages/*.json`, `lib/assistant-knowledge.ts`, `openspec/changes/clinic-weather/`.
- **Còn dở / ghi chú:** Không đổi DB. BMKG bỏ dần mốc đã qua nên route giữ thêm bản đầu tiên của ngày (URL kèm `?d=ngày`); ngày nào không ai mở CRM trước trưa thì buổi Sáng có thể trống. Đổi giờ buổi ở `WEATHER_PARTS`. Chưa thử bằng tài khoản thật.

### 2026-12-26 — Đối chiếu số trang Báo cáo với DB và Facebook
- **Thay đổi:** tính lại bằng SQL và Meta kỳ 20–26/12 và 13–19/12: 10 ô số, % so kỳ trước, bảng ngày, bảng Telesales, tổng tiền theo Sales đều khớp công thức. Sửa 1 lỗi tiềm ẩn: tải khách xếp theo `id` thay cho `created_at` (hơn 1.000 khách có thể trùng / sót dòng).
- **File ảnh hưởng:** `app/(app)/reports/actions.ts`
- **Còn dở / ghi chú:** tuần 13–19/12 có 43 trên 103 thẻ nhập trễ (khách đến từ trước), nên % so kỳ trước của Mua và Doanh thu tuần 20–26/12 bị thấp giả. Chưa đối chiếu lại Data theo tag SMAX. Cần người xem: cặp thẻ ALIS0200/0201, ALIS0199/0218, ALIS0286/0287; 20 tour 20–25/12 chưa Master nào nhận; lịch quá ngày còn Chưa đến.

### 2026-12-26 — Trang Báo cáo: tỉ lệ so với Tin nhắn, bỏ dòng ROAS (openspec report-message-rates)
- **Thay đổi:** ô Data, Đặt cọc, Đặt lịch, Đã đến, Mua ở `/reports` hiện thêm phần trăm cạnh số = số đó / Tin nhắn. Bỏ dòng ROAS và tỷ giá dưới Doanh thu. Phễu (theo bước liền trước) và Tỉ lệ chốt giữ nguyên. Bảng Chi tiết từng ngày hiện 7 ngày gần nhất, còn lại sau nút "Xem thêm"; kèm phần trăm so với Tin nhắn, bỏ cột Chi tiêu / Data, thêm cột %Ads = Chi tiêu / Doanh thu. Tỉ lệ hiện một kiểu "X - X%" (`CountShare`); bảng Telesales bỏ cột Tỉ lệ đặt lịch (nay nằm ở Lượt đặt lịch mới), Đến trong ngày kèm tỉ lệ trên Đã đến. Thêm ô Trung bình đơn = Doanh thu / Mua; ô số xếp 5 + 6. Cột Data của bảng Telesales đổi tên thành "Khách SMAX" (cách tính giữ nguyên).
- **File ảnh hưởng:** `components/reports/{reports-view,telesales-report-view,count-share}.tsx`, `lib/reports.ts` (+ test), `messages/*.json`, `lib/assistant-{knowledge,data}.ts`, `openspec/changes/report-message-rates/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-25 — Báo cáo SMAX tải nhanh, tránh SMAX treo (openspec smax-fast-load)
- **Thay đổi:** Báo cáo SMAX gộp khách IG ↔ WA bằng 1 lượt "IG có SĐT" thay cho IG 30 ngày trước + đọc tin nhắn: 1 tuần còn 11 lượt gọi thay vì ~53. SMAX treo ngẫu nhiên ~1/30 lượt gọi: quá 2,5 giây thì gọi thêm 1 lượt song song, lấy lượt về trước (`lib/hedge.ts`), thay cho giờ chờ 4, 8, 15 giây. Đo từ máy: 1 tuần 1,3–3,7 giây. Số lệch cách cũ 5 trên 1.829 khách mới.
- **File ảnh hưởng:** `lib/{smax-threads,hedge}.ts` (+ test), `openspec/changes/smax-fast-load/`
- **Còn dở / ghi chú:** chưa đo trên Vercel. Marketing vẫn dùng `fetchIgByPhone` (nặng) nhưng có phần gọi song song. Không có migration.

### 2026-12-25 — Cột Data của Telesales tải nhanh (openspec telesales-data-column)
- **Thay đổi:** trên trang thật cột Data chờ quá lâu vì kéo cả khách cũ, IG 30 ngày trước và từng tin nhắn. Nay `fetchStaffData` chỉ tải hội thoại tạo trong kỳ + 1 lượt IG có SĐT: 7 ngày ~1 giây, 25 ngày ~2 giây, 86 ngày ~14 giây (đo từ máy, không phải Vercel). Lệch Báo cáo SMAX vài khách. Mọi lượt gọi danh sách hội thoại SMAX: chờ 4 giây rồi gọi lại, tối đa 3 lượt (4, 8, 15 giây), vì SMAX có lúc treo cả loạt 10–20 giây.
- **File ảnh hưởng:** `lib/{smax-threads,assistant-knowledge}.ts`, `app/api/telesales-data/route.ts`, `openspec/changes/telesales-data-column/`
- **Còn dở / ghi chú:** chưa đo trên Vercel. Không có migration.

### 2026-12-25 — Bảng Hiệu suất nhân viên Telesales: cột Data (openspec telesales-data-column)
- **Thay đổi:** thêm cột Data = khách mới trong kỳ mang tag tên nhân viên trên SMAX (cùng hàm đếm với Khách mới ở Báo cáo SMAX). Tỉ lệ đặt lịch = Lượt đặt lịch mới / Data, thay cho lượt đặt lịch / hội thoại theo ID SMAX (chỉ Zila có ID nên các bạn khác hiện "-"). Data tải riêng qua `/api/telesales-data`, tối đa 92 ngày. ID SMAX giờ chỉ còn dùng ở trang Chăm sóc. Ở trang Báo cáo: bỏ thanh tím ở cột Lượt đặt lịch, thay bằng huy hiệu hạng 1–3 (vàng, bạc, đồng) cạnh tên.
- **File ảnh hưởng:** `app/api/telesales-data/route.ts`, `lib/{smax-inbox,smax-threads,telesales-report,marketing,assistant-knowledge}.ts` (+ test), `app/(app)/reports/{actions,telesales/actions}.ts`, `app/(app)/customers/smax-report/actions.ts`, `components/reports/{telesales-report-view,rank-badge}.tsx`, `messages/*.json`, `openspec/changes/telesales-data-column/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration. Telesales mới: thêm tag vào `INBOX_STAFF` (`lib/smax-inbox.ts`), tên phải trùng tên tài khoản CRM.

### 2026-12-25 — Thời tiết chi nhánh trên header (openspec clinic-weather)
- **Thay đổi:** Header máy tính và điện thoại, cạnh chuông, có nút thời tiết: icon động + nhiệt độ hiện tại ở Kramat Pela, Jakarta Selatan. Bấm mở bảng Hôm nay / Ngày mai: cảnh SVG động (nắng, trăng sao, mây, sương, mưa nhẹ / vừa / to, sấm chớp), nhiệt độ, độ ẩm, giờ có mưa, từng mốc 3 giờ. Nguồn BMKG, lưu tạm 30 phút ở server; BMKG lỗi thì nút không hiện.
- **File ảnh hưởng:** `lib/weather.ts`, `lib/weather-bmkg.ts` (+ test), `app/api/weather/route.ts`, `components/layout/{weather-art,weather-button,app-shell}.tsx`, `app/globals.css`, `messages/*.json`, `lib/assistant-knowledge.ts`.
- **Còn dở / ghi chú:** Không đổi DB. Đổi địa chỉ chi nhánh: sửa tên khu vực ở `lib/weather.ts` và mã phường ở `lib/weather-bmkg.ts`. BMKG bắt buộc hiện tên nguồn, đừng bỏ chữ "BMKG". Đã xem hình trên trang tĩnh, chưa thử trong CRM bằng tài khoản thật.

### 2026-12-25 — Nút Chia lại giá trên thẻ (openspec card-price-split)
- **Thay đổi:** gói bán chung một giá bị nhập hết tiền vào một dòng thì sửa được trong một lần lưu: đổi giá nhiều dòng, thêm dịch vụ còn thiếu, chỉ kiểm tổng cuối (không thấp hơn số đã thu). Dịch vụ thêm ở đây không tính Upsale, không gửi Meta, nên tổng không được tăng. Dòng Master đã nhận tour vẫn khoá giá. Ô Đổi dịch vụ / giá báo lỗi thì chỉ sang nút này. Đã sửa tay thẻ ALIS0297 (nay là CB0297): VIP 5.500.000 + Nano Lip 5.500.000.
- **File ảnh hưởng:** `lib/cards.ts` (+ test), `app/(app)/cards/actions.ts`, `components/cards/{split-price-button,edit-item-button,card-drawer}.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`, `supabase/migrations/20261226100000_card_price_split.sql`, `openspec/changes/card-price-split/`
- **Còn dở / ghi chú:** migration đã chạy trên DB thật 25/12/2026 (chỉ thêm 1 hàm, chưa sao lưu DB trước đó). Chủ dự án đã xem và duyệt giao diện. Nhãn trong `messages/*.json` và câu trong `lib/assistant-knowledge.ts` đã lên `main` trước, cùng PR #308.

### 2026-12-25 — Trợ lý CRM: hỏi quảng cáo gì trả lời nấy
- **Thay đổi:** "nay quảng cáo chi bao nhiêu" chỉ còn một câu, không thẻ. Hỏi đặt lịch, khách tiềm năng, so kỳ trước thì thêm thẻ số liệu. Hỏi chiến dịch nào tốt hoặc nhờ đánh giá mới nêu Đang tốt / Nên xem lại. AI chọn mức ở trường `show`.
- **File ảnh hưởng:** `lib/assistant-ads.ts`, `lib/assistant{,-data,-server,-knowledge}.ts` (+ test), `components/layout/assistant-ads-card.tsx`, `openspec/changes/assistant-ads-card/`
- **Còn dở / ghi chú:** câu trả lời cũ đã lưu trong khung chat vẫn giữ thẻ đầy đủ.

### 2026-12-25 — Lý do không mua nằm chung Ghi chú Sales (openspec no-purchase-status)
- **Thay đổi:** lý do + chi tiết của lịch Đã đến không mua hiện như 1 ghi chú Sales (avatar, người ghi, giờ), không còn dòng riêng phía trên. Áp dụng ở cột bảng, drawer Ghi chú Sales, drawer lịch hẹn. Chỉ gộp lúc hiện: lý do vẫn lưu ở `no_purchase_reason` / `no_purchase_note` cho báo cáo; người ghi + giờ lấy từ `clinic_appointment_logs`.
- **File ảnh hưởng:** `lib/appointments.ts` (+ test), `app/(app)/appointments/page.tsx`, `components/appointments/{status-tags,appointments-manager,appointment-drawer,appointment-board}.tsx`, `types/appointment.ts`, `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration. Hồ sơ 360° giữ nguyên.

### 2026-12-25 — Bỏ dòng ghi chú giải thích dưới số liệu
- **Thay đổi:** chủ dự án không thích dòng chữ giải thích cách tính trên màn hình. Đã bỏ "Mũi tên tăng, giảm: so với kỳ trước (…)" ở Quản lý bán hàng và đoạn giải thích dưới bảng Theo từng Sales ở Báo cáo Sales. Mũi tên và % giữ nguyên; cách tính nằm trong kiến thức trợ lý.
- **File ảnh hưởng:** `components/appointments/appointments-manager.tsx`, `components/reports/sales-report-view.tsx`, `lib/assistant-knowledge.ts`, `messages/*.json`, `openspec/changes/sales-management-stats/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-25 — Trợ lý CRM xem quảng cáo Facebook, có thẻ kết quả
- **Thay đổi:** quản trị viên hỏi "nay tiêu bao nhiêu, camp nào ok" được 2-3 tin nhắn ngắn và thẻ: chi tiêu, tin nhắn, KH tiềm năng, đặt lịch, biểu đồ theo ngày, chiến dịch chia nhóm. Khung chat có nút mở rộng. `FB_TOKEN` chỉ ở máy chủ, không gửi cho AI.
- **File ảnh hưởng:** `lib/assistant-ads.ts` (+ test), `lib/assistant{,-data,-server,-knowledge}.ts`, `components/layout/assistant{,-ads-card}.tsx`, `messages/*.json`, `supabase/migrations/20261225230000_assistant_card.sql`, `openspec/changes/assistant-ads-card/`
- **Còn dở / ghi chú:** migration đã chạy trên DB thật 25/12/2026. `FB_TOKEN` ở `.env.local` hết hạn từ 05/12/2026 nên chưa thử được đường lấy số thật từ đầu tới cuối; thẻ mới xem bằng trang tĩnh.

### 2026-12-25 — Trợ lý CRM tra số liệu cho quản trị viên (openspec assistant-admin-data)
- **Thay đổi:** quản trị viên hỏi được số liệu thật (doanh thu, thẻ combo, xếp hạng Sales, lịch hẹn, tour, nghỉ phép…). AI viết câu SELECT trên các view ở schema `assistant`, DB chạy chỉ đọc qua `assistant_query` (tự kiểm `is_admin()`), mã điền số vào câu trả lời nên AI không bịa số được. Không có tên, SĐT khách. Vai trò khác không đổi.
- **File ảnh hưởng:** `supabase/migrations/20261225210000_assistant_admin_data.sql`, `lib/assistant{,-data,-server,-knowledge}.ts` (+ test), `components/layout/{assistant,app-shell}.tsx`, `app/(app)/layout.tsx`, `messages/*.json`, `openspec/changes/assistant-admin-data/`
- **Còn dở / ghi chú:** migration ĐÃ chạy trên DB thật 25/12 (chỉ thêm view, role và hàm; số khớp bảng gốc). Chưa hỏi thử trên trình duyệt. **Đổi công thức tiền / công / KPI thì sửa cả view trong schema `assistant` và `SCHEMA` ở `lib/assistant-data.ts`.**

### 2026-12-25 — Chuông thông báo: 2 tab Chưa đọc / Đã đọc (openspec notification-read-tabs)
- **Thay đổi:** bảng chuông chia 2 tab, nhóm Hôm nay / Hôm qua / Trước đó. Mở chuông không còn tự đánh dấu đã đọc; bấm tin nào thì tin đó đã đọc, có nút Đọc tất cả. Tải riêng 100 tin chưa đọc + 20 tin đã đọc.
- **File ảnh hưởng:** `components/layout/notification-bell.tsx`, `lib/notifications.ts` (+ test), `lib/assistant-knowledge.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-25 — Quản lý bán hàng: ô tìm nhận cả mã thẻ
- **Thay đổi:** ô tìm khớp thêm mã thẻ ở cột Thẻ liệu trình (cả mã hoặc chỉ phần số), vẫn theo khoảng ngày đang lọc.
- **File ảnh hưởng:** `components/appointments/appointments-manager.tsx`, `lib/assistant-knowledge.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-25 — Lý do không mua chuyển sang cột Ghi chú Sales (openspec no-purchase-status)
- **Thay đổi:** bảng Quản lý bán hàng: lý do và chi tiết của lịch Đã đến không mua hiện ở cột Ghi chú Sales, trên ghi chú gần nhất; cột trạng thái chỉ còn nhãn. Thẻ lịch trên điện thoại và hồ sơ 360° giữ nguyên.
- **File ảnh hưởng:** `components/appointments/appointments-manager.tsx`, `lib/assistant-knowledge.ts`, `openspec/changes/no-purchase-status/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Không có migration.

### 2026-12-25 — Thẻ combo mày + môi mang mã CB (openspec combo-card-code)
- **Thay đổi:** thẻ có dịch vụ nhóm Alis và nhóm Bibir có mã CB + số (trước đây theo dịch vụ giá cao nhất: ALIS / BIBIR). Bán thêm hoặc gỡ dịch vụ thì chữ đầu tự đổi, số giữ nguyên. Lịch sử thẻ hiện mã cũ → mã mới.
- **File ảnh hưởng:** `supabase/migrations/20261225190000_combo_card_code.sql`, `lib/{cards,assistant-knowledge}.ts` (+ test), `types/card.ts`, `messages/*.json`, `openspec/changes/combo-card-code/`
- **Còn dở / ghi chú:** migration ĐÃ chạy trên DB thật 25/12 (thử trong giao dịch hoàn tác trước; 22 thẻ đổi mã, số giữ nguyên; không sao lưu trước, mã cũ có trong `card_audit`). Thẻ đã huỷ ALIS0033 và thẻ sheet (SH…) giữ mã cũ. Chưa xem trên trình duyệt.

### 2026-12-25 — Quản lý bán hàng: tỉ lệ, so kỳ trước, tiền viết gọn ở ô số liệu (openspec sales-management-stats)
- **Thay đổi:** Đã đến / Hủy, Đổi lịch / Chưa đến có tỉ lệ trên Tổng khách hàng; Tổng thực thu / Còn phải thu có tỉ lệ trên Giá trị dịch vụ. Mũi tên so với kỳ liền trước cùng số ngày (chủ dự án chốt), trừ ô Chưa đến. Ô tiền hẹp hơn 9em thì tự viết gọn (`FitRupiah`, thuần CSS). Màn từ 1536px: 3 ô tiền rộng hơn 4 ô đếm.
- **File ảnh hưởng:** `components/appointments/appointments-manager.tsx`, `components/common/fit-rupiah.tsx`, `components/reports/delta-hint.tsx`, `lib/{currency,assistant-knowledge}.ts`, `messages/*.json`, `openspec/changes/sales-management-stats/`
- **Còn dở / ghi chú:** đã đo bố cục bằng trang tĩnh ở 390, 1366, 1920px; chưa xem trang thật với dữ liệu thật. Không có migration.

### 2026-12-25 — Trang Báo cáo: một loại tiền theo ngôn ngữ, ROAS ghi công thức (openspec report-currency-by-locale)
- **Thay đổi:** mọi số tiền ở `/reports` theo ngôn ngữ: vi → VND, id / en → Rupiah (tỷ giá cố định `IDR_TO_VND`). Dưới Doanh thu ghi "ROAS = Doanh thu / Chi tiêu" và tỷ giá. Giá trị ROAS không đổi.
- **File ảnh hưởng:** `lib/{currency,assistant-knowledge}.ts`, `lib/reports.test.ts`, `components/reports/{reports-view,report-breakdown,sales-report-view,master-report-view}.tsx`, `messages/*.json`, `openspec/changes/report-currency-by-locale/`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Trang Marketing, Báo cáo Sales, Báo cáo Master riêng giữ nguyên loại tiền cũ. Không có migration.

### 2026-12-25 — Kiểm tra booking, Lý do chưa đặt lịch: bấm tên khách mở hồ sơ 360° (openspec booking-check, potential-reason-check)
- **Thay đổi:** tên khách ở bảng và ở ngăn chi tiết của tab Kiểm tra booking và tab Lý do chưa đặt lịch bấm được, mở hồ sơ khách 360°; Trước / Tiếp theo danh sách đang lọc.
- **File ảnh hưởng:** `components/customers/{booking-check-view,potential-check-view}.tsx`, `lib/assistant-knowledge.ts`, `openspec/changes/{booking-check,potential-reason-check}/`
- **Còn dở / ghi chú:** chưa bấm thử trên trình duyệt.

### 2026-12-25 — Nút tạo tóm tắt AI ở cửa sổ Tin nhắn, bỏ Claude dùng Beeknoee (openspec chat-summary-bee)
- **Thay đổi:** cửa sổ Tin nhắn chưa có bản tóm tắt thì có nút Tóm tắt bằng AI. Cả 3 chỗ còn gọi Claude (nút tóm tắt, tự tóm tắt khi lead-form tạo khách, tách chân dung từ ghi chú) chuyển sang `askAi` của Beeknoee; SĐT, email, link được che trước khi gửi. Gỡ `@anthropic-ai/sdk` và `ANTHROPIC_API_KEY`.
- **File ảnh hưởng:** `lib/{chat-summary,beeknoee,assistant-knowledge}.ts`, `components/appointments/messages-modal.tsx`, `app/lead-form/actions.ts`, `messages/*.json`, `package.json`, `.env.example`, `openspec/changes/chat-summary-bee/`
- **Còn dở / ghi chú:** đã gọi thử Beeknoee với hội thoại và ghi chú mẫu, đạt. Chưa bấm thử trên trình duyệt. Không có migration.

### 2026-12-25 — Trạng thái lịch "Đã đến không mua" kèm lý do (openspec no-purchase-status)
- **Thay đổi:** lịch hẹn có thêm trạng thái `no_purchase`, bắt buộc chọn 1 trong 9 lý do ("Khác" phải ghi chi tiết). Vẫn tính là khách đã đến, nên Khách đến và Tỉ lệ chốt không đổi. Báo cáo Sales thêm ô và cột Không mua, bảng Lý do không mua, ô và cột TB / khách mua (Giá trị thẻ bán / số khách mua, mỗi khách đếm 1 lần). Lịch đã có thẻ thì không chọn được; bán thẻ trong ngày thì lịch tự về Đã đến.
- **File ảnh hưởng:** `supabase/migrations/20261225170000_no_purchase_status.sql`, `types/appointment.ts`, `lib/{appointments,kpi,sales-report,assistant-knowledge}.ts` (+ test), `app/(app)/{appointments,cards/report,customers}/`, `components/{appointments,customers,reports}/`, `messages/*.json`, `openspec/changes/no-purchase-status/*`
- **Còn dở / ghi chú:** migration ĐÃ chạy trên DB thật 25/12 (không sao lưu trước: máy chưa có pg_dump; chỉ thêm 2 cột trống và sửa hàm). Lịch cũ Đã đến mà chưa có thẻ giữ nguyên, Sales tự đổi nếu cần. Chưa xem trên trình duyệt.

### 2026-12-25 — Báo cáo từng bộ phận nằm trong menu của bộ phận đó (openspec reports-in-department-menu)
- **Thay đổi:** Báo cáo Telesales xuống dưới Khách hàng, Báo cáo Sales dưới Quản lý bán hàng, Báo cáo Master dưới Tour. "Báo cáo" ở nhóm Quản trị chỉ còn trang tổng. Đường dẫn và quyền giữ nguyên.
- **File ảnh hưởng:** `lib/menu.ts` (+ test), `lib/assistant-knowledge.ts`
- **Còn dở / ghi chú:** không có migration; chưa xem trên trình duyệt.

### 2026-12-25 — Bổ sung kiến thức còn thiếu cho Trợ lý CRM
- **Thay đổi:** thêm vào kho kiến thức: SĐT điền sẵn ở lead form, biểu đồ Cơ cấu, phễu và bảng từng nhân viên ở Báo cáo; sửa câu về Công nợ và tour chưa ai nhận. Rà lại mọi thay đổi từ 14/12, thêm: chấm xanh / cam ở Sales Management, Khách đến nhiều hơn đặt lịch ở Báo cáo SMAX, 4 số cuối SĐT trên thẻ tour. Quy tắc từ nay: đổi tính năng hay luật nghiệp vụ thì cập nhật `lib/assistant-knowledge.ts` trong cùng lần sửa.
- **File ảnh hưởng:** `lib/assistant-knowledge.ts`, `AGENTS.md`
- **Còn dở / ghi chú:** chưa hỏi thử trợ lý bằng AI thật.

### 2026-12-25 — Hoa hồng Sales 0,5% thay cho 5% (openspec sales-report)
- **Thay đổi:** Chủ dự án báo tỷ lệ đúng là 0,5% tiền thực thu. Đổi `SALES_RATE`, áp dụng cho Báo cáo và Báo cáo Sales, mọi kỳ (tính lúc mở trang, không lưu DB). Nhãn hiện 0,5% theo ngôn ngữ. Hoa hồng người giới thiệu vẫn 5%. Cùng ngày: sửa SĐT 1 khách theo yêu cầu (sửa tay dữ liệu).
- **File ảnh hưởng:** `lib/reports.ts`, `lib/sales-report.ts`, `lib/assistant-knowledge.ts` (+ test), `app/(app)/reports/actions.ts`, `components/reports/reports-view.tsx`, `messages/*.json`, `openspec/changes/sales-report/*`
- **Còn dở / ghi chú:** không có migration; chưa xem trên trình duyệt.

### 2026-12-25 — AI tìm lý do khách tiềm năng chưa đặt lịch (openspec potential-reason-check)
- **Thay đổi:** Quản lý khách hàng có tab **Lý do chưa đặt lịch** (`/customers/potential/analysis`, quyền `telesales.view`). AI đọc 40 tin SMAX gần nhất mỗi khách, chọn 1 trong 14 lý do, gom 4 nhóm: Cần đặt lịch ngay / Do Lavian / Do khách / Chưa rõ. Có bảng đếm theo lý do và theo Telesales. Phần chạy theo lô tách ra `useCheckRun`, Kiểm tra booking dùng chung; `askAi`, `customerChat` ở `lib/booking-check-server.ts` cũng dùng chung.
- **File ảnh hưởng:** `supabase/migrations/20261225150000_potential_checks.sql`, `lib/potential-check{,-server}.ts` (+ test), `lib/booking-check{,-server}.ts`, `app/api/potential-check/route.ts`, `app/(app)/customers/potential/analysis/page.tsx`, `components/customers/{potential-check-view,potential-tabs,use-check-run,booking-check-view,potential-manager}.tsx`, `lib/assistant-knowledge.ts`, `messages/*.json`, `openspec/changes/potential-reason-check/*`
- **Còn dở / ghi chú:** migration ĐÃ chạy trên DB thật 25/12 (không sao lưu trước vì chỉ thêm bảng mới). Đã chấm 20 hội thoại giả qua AI thật, 2 lượt đúng 40/40; chưa thử với khách thật, chưa xem trên trình duyệt (cả Kiểm tra booking sau khi tách phần chạy lô).

### 2026-12-25 — Quản lý khách hàng có lọc theo khoảng ngày (openspec potential-date-filter)
- **Thay đổi:** thanh lọc trang `/customers/potential` thêm khoảng ngày, chọn lọc theo Liên hệ lại (mặc định) hoặc Ngày tạo. Lọc theo Liên hệ lại thì khách chưa đặt ngày không hiện. Các ô số liệu không đổi theo bộ lọc. Không đổi DB.
- **File ảnh hưởng:** `components/customers/potential-manager.tsx`, `lib/kpi.ts` (+ test), `lib/assistant-knowledge.ts`, `messages/*.json`, `openspec/changes/potential-date-filter/*`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Trang Khách hàng (`matchesCustomerFilters`) vẫn cắt ngày tạo theo UTC: khách tạo trước 7h sáng bị tính vào hôm trước.

### 2026-12-25 — Báo cáo Telesales ẩn nhân viên không có số liệu (openspec hide-idle-telesales-staff)
- **Thay đổi:** bảng Hiệu suất nhân viên Telesales không hiện người không có hội thoại, đặt lịch và lịch hẹn nào trong kỳ. Có lịch hẹn mà khách không đến, hoặc có hội thoại mà chưa đặt được lịch, thì vẫn hiện (0%). Dòng Tổng không đổi. Không đổi DB.
- **File ảnh hưởng:** `lib/telesales-report.ts` (+ test), `components/reports/telesales-report-view.tsx`, `lib/assistant-knowledge.ts`, `messages/*.json`, `openspec/changes/hide-idle-telesales-staff/*`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt với dữ liệu thật.

### 2026-12-24 — Lead form điền số WhatsApp đang chat (openspec lead-form-wa-phone)
- **Thay đổi:** hội thoại WhatsApp riêng thì ô SĐT điền sẵn số đang chat, không lấy số khách gõ trong tin nhắn; Instagram, nhóm, tài khoản ẩn số (`@lid`) vẫn theo số SMAX lưu. Khách đã có số trong CRM thì hiện số CRM, nên Cập nhật không ghi đè số đã sửa. Không đổi DB.
- **File ảnh hưởng:** `lib/phone.ts` (+ test), `components/lead-form/lead-form.tsx`, `app/lead-form/actions.ts`, `openspec/changes/lead-form-wa-phone/*`
- **Còn dở / ghi chú:** `setFieldValue` / `setFieldsValue` của antd 6 đánh dấu ô "đã chạm"; muốn giá trị về sau còn điền được thì dùng `setFields` với `touched: false`. Đã chạy form thật với dữ liệu SMAX giả (12 tình huống đều đúng); chưa thử trong SMAX bằng tài khoản Telesales.

### 2026-12-24 — Sửa SĐT 1 khách, xoá mềm khách + lịch hẹn trùng (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** khách `581ed286` bị lưu nhầm số WhatsApp của Lavian, đổi về đúng số khách đang chat trên SMAX. Khách trùng `f42af4d1` và lịch hẹn `2122bfbc` (không thẻ, không khoản thu, không tour) xoá mềm trước vì SĐT không được trùng.
- **File ảnh hưởng:** không có (chỉ dữ liệu DB thật). Khôi phục: đặt lại `deleted_at = null` cho 2 dòng trên, nhưng phải đổi SĐT một bên trước.
- **Còn dở / ghi chú:** nguyên nhân ở `components/lead-form/lead-form.tsx` (`c.phone ?? c.phones[0]`): SMAX ghi `phone` theo số khách gõ trong tin nhắn, kể cả khi đó là số của Lavian. Đã sửa mã ở mục trên (change `lead-form-wa-phone`). Còn 16 khách có SĐT khác số WhatsApp đang chat, chưa rà.

### 2026-12-24 — Trợ lý CRM: giọng "em", giải thích nguyên nhân, hiểu trang và lỗi đang gặp
- **Thay đổi:** trả lời kiểu "Dạ em chào anh, vấn đề này là do ...": chào ở câu đầu (sau 6 tiếng không hỏi thì chào lại), nguyên nhân trước, cách xử lý sau. Mỗi câu hỏi gửi kèm trang đang mở và lỗi vừa hiện, nên hỏi "trang này", "lỗi này" là hiểu; khung chat có nút "Giải thích lỗi vừa hiện" và tối đa 2 câu gợi ý hỏi tiếp. Thêm các thông báo hay gặp (voucher, nhận tour, trùng lịch, thiếu quyền, hết phiên) vào kho kiến thức. Đã xem repo GitHub năm 2026, không thêm thư viện (lý do ở `design.md` mục 13). Không đổi DB.
- **File ảnh hưởng:** `lib/assistant{,-server,-knowledge}.ts` (+ test), `lib/toast.ts`, `app/api/assistant/route.ts`, `components/layout/{assistant,app-shell}.tsx`, `messages/*.json`, `openspec/changes/crm-assistant/*`
- **Còn dở / ghi chú:** Chấm bằng AI thật 25/26 câu; câu còn lại đúng nội dung nhưng xin lỗi thay cho lời chào vì người hỏi đang bực. Mỗi câu tốn thêm khoảng 900 token (5đ). Đã xem ảnh chụp khung chat với dữ liệu giả (máy tính, điện thoại, nền tối, tiếng Indonesia); chưa thử trong CRM bằng tài khoản thật. Lỗi hiện ngay trong form (không qua toast) thì trợ lý chưa biết.

### 2026-12-24 — Báo cáo Telesales: bỏ cột Hội thoại, KPI (12%), dòng Khác; thêm đặt lịch mới / cũ, đến trong ngày
- **Thay đổi:** bảng Hiệu suất nhân viên (cả bản điện thoại) gồm Nhân viên, Lượt đặt lịch, Lượt đặt lịch mới (khách tạo trong kỳ), Lượt đặt lịch cũ (phần còn lại), Tỉ lệ đặt lịch, Đã đến, Đến trong ngày. Bỏ dòng "Khác / chưa gán": lịch chưa gán hoặc của người ngoài Telesales vẫn tính ở thẻ số liệu, nên dòng Tổng có thể thấp hơn thẻ. Thêm thẻ số liệu **Đến trong ngày** = khách đã đến mà lịch tạo đúng ngày hẹn (nằm trong Đã đến); 7 thẻ: 4 cột, màn từ 1800px 1 hàng. Tỉ lệ đặt lịch vẫn chia cho số hội thoại SMAX nên vẫn tải SMAX; chú thích "Chưa ghép ID SMAX" chuyển sang cột này. Xoá mốc KPI 12% khỏi mã, khoá dịch và Trợ lý CRM. Không đổi DB.
- **File ảnh hưởng:** `components/reports/telesales-report-view.tsx`, `lib/telesales-report.ts` (+ test), `lib/assistant-knowledge.ts`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Số thật 01–24/12: 257 lịch đã đến, 119 đến trong ngày; 34 lịch được nhập sau ngày khách đến nên không tính là đến trong ngày.

### 2026-12-24 — 4 trang báo cáo: bỏ tiêu đề, ô ngày + Tải lại cùng 1 hàng
- **Thay đổi:** `/reports`, Báo cáo Sales, Báo cáo Master bỏ `PageHeader`; ô chọn ngày và nút Tải lại chung 1 hàng như Báo cáo Telesales (điện thoại: ô ngày giãn hết chỗ, nút chỉ còn icon). Cả 4 trang dùng chung `ReportToolbar`; nhãn nút lấy từ `reports.refresh` nên bản tiếng Anh của 3 trang kia đổi "Refresh" thành "Reload". Xoá khoá dịch không còn dùng.
- **File ảnh hưởng:** `components/reports/{report-toolbar,reports-view,sales-report-view,master-report-view,telesales-report-view}.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt.

### 2026-12-24 — 3 báo cáo theo bộ phận: thêm Báo cáo Master, mở lại Báo cáo Sales (openspec department-reports)
- **Thay đổi:** làm thật theo bản demo 19/12 (`docs/demo-bao-cao/`). Trang mới **Báo cáo Master** (`/tour/report`, menu Báo cáo; quản trị viên và Master Leader): tour đã làm, hoá đơn, công, khách, bán thêm, chưa xác nhận, biểu đồ theo ngày / loại, bảng từng Master, cảnh báo tour quá ngày chưa ai nhận. **Mở lại Báo cáo Sales**, bỏ cờ `SALES_REPORT_HIDDEN`: quản trị viên, Sales Leader xem cả team, Sales xem số của mình. Báo cáo Telesales giữ nguyên số liệu, chỉ tách biểu đồ tròn dùng chung. Trợ lý CRM biết 2 báo cáo này. Không đổi DB.
- **File ảnh hưởng:** `lib/master-report.ts` (+ test), `app/(app)/tour/report/`, `components/reports/{master-report-view,donut,delta-hint,sales-report-view,telesales-report-view}.tsx`, `lib/{menu,permissions,assistant-knowledge}.ts` (+ test), `components/layout/app-shell.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** đã đối chiếu số 1 Master với SQL trên DB thật và xem giao diện bằng dữ liệu mẫu; chưa mở bằng tài khoản thật. Số thật 01–24/12: 178 tour có Master, 0 tour được xác nhận; 74 tour quá ngày chưa ai nhận; Master chưa bán thêm; 146 lịch quá ngày còn Chưa đến nên tỉ lệ chốt Sales cao giả (~95%); 7/9 Telesales chưa ghép ID SMAX nên cột KPI trống.

### 2026-12-24 — Xoá mềm 1 lịch hẹn trùng (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** khách có 2 lịch Chờ xác nhận, Chưa đến (23/12 16:00 và 24/12 12:00). Người dùng chọn xoá lịch 23/12 16:00: đặt `deleted_at` bằng SQL trên DB thật.
- **File ảnh hưởng:** không có mã nguồn.
- **Còn dở / ghi chú:** khôi phục: đặt `deleted_at = null` cho `clinic_appointments` id `a7d63945-cad5-462e-b760-b4cd78e664f2`.

### 2026-12-24 — Trợ lý CRM: đọc trang Tài liệu, trả lời theo ngôn ngữ câu hỏi
- **Thay đổi:** trợ lý trả lời theo phần chữ của các tài liệu mà người hỏi xem được (RLS), kèm link tài liệu; thêm / sửa tài liệu là biết ngay. Trả lời bằng ngôn ngữ của câu hỏi thay vì ngôn ngữ giao diện, kể cả câu cố định. Không đổi DB.
- **File ảnh hưởng:** `lib/assistant-docs.ts` (mới), `lib/assistant{,-server}.ts` (+ test), `components/layout/assistant.tsx`, `messages/*.json`, `openspec/changes/crm-assistant/*`
- **Còn dở / ghi chú:** không đọc được PDF, video, ảnh: quy định chỉ có file PDF thì phải dán chữ vào nội dung tài liệu. Tài liệu trái với `lib/assistant-knowledge.ts` thì trợ lý theo file này. Mỗi câu khoảng 90–100đ (gửi 18.000–20.000 token). Chấm bằng AI thật 64/64 câu; chưa thử trong CRM bằng tài khoản thật. Key Beeknoee chặn khi gọi quá khoảng 30 request / phút, chung với Kiểm tra booking.

### 2026-12-24 — Đổi model AI trước khi hết miễn phí
- **Thay đổi:** Kiểm tra booking và Trợ lý CRM chuyển từ `bee-tok/deepseek-v4.1-flash-1214` (miễn phí đến hết 25/12) sang `deepseek/deepseek-v4.1-flash-1214`: cùng model, nhà cung cấp khác, nhanh hơn, 5.033đ / 1 triệu token vào và 20.130đ / 1 triệu token ra (gói Free). Tên model gom về một chỗ. Không đổi DB.
- **File ảnh hưởng:** `lib/beeknoee.ts` (mới), `lib/{assistant,booking-check}-server.ts`, `app/api/booking-check/route.ts`
- **Còn dở / ghi chú:** chấm bằng AI thật: trợ lý 21/21 câu, booking giả lập 5/5; chưa chấm lại trên booking thật. `deepseek/deepseek-v4-flash-0731` rẻ hơn khoảng 1/4, cũng đạt 21/21 và 5/5, nhưng là model khác nên phải chấm lại Kiểm tra booking nếu đổi. Chưa biết số dư Beeknoee.

### 2026-12-24 — Trợ lý CRM thành nút nổi góc phải dưới (openspec crm-assistant)
- **Thay đổi:** bỏ nút ở thanh đầu trang, thay bằng nút nổi mở hộp chat (điện thoại: toàn màn hình). Hộp chat không che thao tác của trang, chuyển trang vẫn mở. Khung `Page` chừa thêm chỗ cuối trang cho nút. Bỏ dòng ghi chú dưới ô nhập theo yêu cầu. Không đổi DB.
- **File ảnh hưởng:** `components/layout/{assistant,app-shell,page}.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** đã xem ảnh chụp với dữ liệu giả (máy tính, tablet, điện thoại, nền tối), chưa xem với tài khoản thật.

### 2026-12-24 — Trợ lý CRM: chatbot trả lời cách dùng hệ thống (openspec crm-assistant)
- **Thay đổi:** nút dấu hỏi trên thanh đầu trang mở khung chat ở mọi trang, 3 ngôn ngữ. Kiến thức chia 27 chủ đề, mỗi chủ đề có phần tổng quan (ai cũng hỏi được) và phần chi tiết (chỉ người mở được trang đó). Phần không được xem không gửi cho AI. AI (Beeknoee) không đọc DB, không có công cụ; ngoài lề / bẻ lệnh thì hiện câu cố định. Không thêm thư viện. Hội thoại lưu DB: tải lại hay đổi thiết bị vẫn còn; quản trị viên xem mọi câu hỏi ở trang Câu hỏi trợ lý.
- **File ảnh hưởng:** `lib/assistant{,-knowledge,-server}.ts` (+ test), `app/api/assistant/route.ts`, `app/(app)/feedback/assistant/page.tsx`, `components/feedback/assistant-log-view.tsx`, `components/layout/{assistant,app-shell}.tsx`, `lib/menu.ts`, `messages/*.json`, `.env.example`, migration `20261224150000_assistant_messages.sql`
- **Còn dở / ghi chú:** chấm bằng AI thật 48 câu (nhiều vai trò, bẻ lệnh, ngoài lề): 47 đúng loại, câu còn lại không lộ gì. Chưa xem trên trình duyệt, chưa gọi thử route `/api/assistant`. Cần `BEEKNOEE_API_KEY` trên Vercel. Hạn mức 30 request / phút dùng chung với Kiểm tra booking. Migration `20261224150000` đã chạy trên DB thật 24/12. Hoa hồng Sales chỉ quản trị viên hỏi được, vì Báo cáo Sales đang ẩn.

### 2026-12-24 — Khách đã đến tự tính là Đã xác nhận (openspec arrived-is-confirmed)
- **Thay đổi:** `confirmStatus` trả Đã xác nhận khi khách đã đến, dù Telesales chưa bấm xác nhận. Áp dụng ở Sales Management (cột, lọc, nhóm), drawer lịch hẹn và Báo cáo Telesales: số Đã xác nhận tăng, kể cả kỳ trước. Không đổi DB.
- **File ảnh hưởng:** `lib/kpi.ts`, `lib/telesales-report.test.ts`, `openspec/specs/appointments-status/spec.md`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt.

### 2026-12-24 — Xoá mềm 3 lịch hẹn theo yêu cầu (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** đặt `deleted_at` bằng SQL trên DB thật: 2 lịch Chưa đến (24/11 và 24/12) của một khách đã đến ngày 23/12; 1 lịch Đổi lịch 02/01/2027 11:05 trùng với lịch 11:00 cùng khách. Telesales phụ trách nhận thông báo huỷ lịch.
- **File ảnh hưởng:** không có mã nguồn.
- **Còn dở / ghi chú:** khôi phục: đặt `deleted_at = null` cho `clinic_appointments` id `edce58f1-da50-424f-bd3b-195faa549c0b`, `71bae959-cf21-4009-b453-06cb688919df`, `c4024e37-708a-43d4-9772-29826f193693`.

### 2026-12-24 — Lịch nghỉ hiện ngày lễ Indonesia 2027 (openspec leave-holidays)
- **Thay đổi:** 18 ngày lễ + 8 ngày nghỉ chung năm 2027 hiện trên Lịch nghỉ: số ngày đỏ, tên lễ cạnh số ngày và ở panel ngày đang chọn; đủ 3 ngôn ngữ. Danh sách của chủ dự án, đã khớp SKB 3 Menteri. Không đổi cách đếm ngày nghỉ và luật duyệt đơn. Không đổi DB.
- **File ảnh hưởng:** `lib/holidays.ts` (+ test), `components/leave/leave-calendar.tsx`, `messages/*.json`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Mỗi năm, khoảng tháng 9 có SKB mới thì thêm ngày lễ năm sau vào `lib/holidays.ts`.

### 2026-12-24 — Booking Management: lọc theo khoảng ngày hẹn (openspec bookings-date-filter)
- **Thay đổi:** tab Danh sách có ô khoảng ngày hẹn trước ô tìm kiếm. Ô ngày luôn khớp với tab: Hôm nay / Ngày mai hiện đúng ngày đó, đổi hoặc xoá ngày thì sang Tất cả; Cần xử lý lọc kết hợp với khoảng ngày. Đang chọn ngày thì xếp theo giờ hẹn tăng dần. Xoá bộ lọc xoá cả ngày. 4 thẻ số liệu vẫn tính trên toàn bộ lịch.
- **File ảnh hưởng:** `components/appointments/bookings-manager.tsx`
- **Còn dở / ghi chú:** tsc, eslint, test sạch; không đổi DB. Chưa xem trên trình duyệt.

### 2026-12-24 — Lịch nghỉ có ảnh nhân viên trên thanh nghỉ (openspec calm-filters-calendar)
- **Thay đổi:** thanh nghỉ trên máy tính hiện ảnh 18px + tên, chấm màu loại nghỉ dời sang cuối thanh; thanh cao 24px (trước 22px). Điện thoại vẫn là chấm màu vì ô ngày quá hẹp, ảnh có ở danh sách bên dưới.
- **File ảnh hưởng:** `components/leave/leave-calendar.tsx`
- **Còn dở / ghi chú:** tsc, eslint, test sạch. Mới xem bằng bản mô phỏng tĩnh (sáng, tối), chưa xem trên app thật.

### 2026-12-24 — Chặn duyệt 2 người cùng bộ phận nghỉ một ngày (openspec leave-block-team-conflict)
- **Thay đổi:** luật 22/12 chỉ quyết định đơn nào tự duyệt, quản lý vẫn duyệt tay được đơn trùng ngày. Nay trigger DB từ chối duyệt (kể cả admin) nếu đã có người cùng bộ phận (gộp Leader) được duyệt nghỉ trùng ngày; câu báo nêu tên người đó. Muốn duyệt thì huỷ phép người trước. Không có ngoại lệ cho nghỉ ốm (người dùng chốt). Khác bộ phận vẫn nghỉ cùng ngày được.
- **File ảnh hưởng:** `supabase/migrations/20261224100000_leave_block_team_conflict.sql`, `supabase/migrations/20261224100100_seed_leave_guide.sql` (hướng dẫn 3 thứ tiếng), `app/(app)/leave/actions.ts`, `messages/*.json`, `docs/user-guide/leave-guide.*.md`, `docs/user-guide/tools/make_seed.py`
- **Còn dở / ghi chú:** 2 migration ĐÃ chạy trên DB thật 24/12 (luật qua MCP, hướng dẫn qua REST; bản hướng dẫn cũ ở `~/lavian-backup/leave-guide-20261224.json`), đã thử lại trong transaction hoàn tác, đều đúng. Câu báo có tên người nghỉ có từ khi PR này lên production. Ngày trùng 01/01/2027 đã được huỷ phép một người (24/12), không còn ngày sắp tới nào trùng. Chưa thử trên trình duyệt.

### 2026-12-23 — Ô Nguồn khi tạo khách tay (openspec manual-customer-source)
- **Thay đổi:** form Thêm khách và phần tạo nhanh khách ở Thêm lịch hẹn bắt buộc chọn Nguồn (WhatsApp / Instagram / Khác); trước đây khách tạo tay luôn bị ghi Instagram. Khách chưa có hội thoại SMAX thì sửa được nguồn; đã có hội thoại thì server chặn. Không đổi DB.
- **File ảnh hưởng:** `components/customers/{source-field,customer-dialog}.tsx`, `components/appointments/create-appointment-drawer.tsx`, `app/(app)/{customers,appointments}/actions.ts`, `lib/customer-options.ts` (+ test), `types/customer.ts`, `messages/*.json`
- **Còn dở / ghi chú:** Chưa thử trên trình duyệt. 75 khách không có hội thoại SMAX vẫn ghi Instagram, nhân viên phải tự sửa khách nào thật ra từ WhatsApp. WA 3637 không có khách nào vào CRM qua SMAX; muốn khỏi nhập tay thì nối lại số này với SMAX.

### 2026-12-22 — Bớt truy vấn lặp, bỏ cột tải thừa (openspec lean-queries)
- **Thay đổi:** hàm giá `net_price` đổi sang plpgsql (285 tour ~98 → ~36 ms, kết quả y hệt); đổi trạng thái lịch đọc lịch 1 lần thay vì 3; báo cáo Telesales 1 truy vấn lịch thay vì 2; gửi lại sự kiện Meta không đọc từng khách; `fetchAll` 1.005 dòng còn 3 request (trước 6); bỏ cột không dùng ở danh sách lịch hẹn, khách, thẻ.
- **File ảnh hưởng:** `app/(app)/{appointments,tour,marketing,customers,reports/telesales}`, `lib/supabase/fetch-all.ts`, `lib/fetch-all.test.ts`, `types/{appointment,card,customer,customer-360}.ts`, `supabase/migrations/20261222200000_net_price_plpgsql.sql`
- **Còn dở / ghi chú:** Migration ĐÃ chạy trên DB thật 22/12. Chưa thử bằng tài khoản thật. Hiện lại cột Người tạo ở Lịch hẹn thì phải thêm `created_by` vào select của trang.

### 2026-12-22 — Tăng tốc mở trang và lưu dữ liệu (openspec fast-page-gate)
- **Thay đổi:** bỏ truy vấn hồ sơ trong `proxy.ts` (trung vị ~440 ms, p95 ~1 giây trước mỗi lần mở trang / server action), kiểm khoá tài khoản + quyền chuyển vào từng trang bằng `openPage`; tài khoản không hoạt động có quyền rỗng; trang Tour từ 5 lượt truy vấn nối tiếp còn 2; index lịch hẹn theo khách. Vòng lặp lồng nhau trên thẻ / tour / lịch đổi sang 1 lượt bằng `groupBy` (`lib/group-by.ts`): `journeyDue` 16,6 → 2,4 ms, lọc ngày 9.885 lịch 27 → 4 ms mỗi lần vẽ (ngày của danh sách lớn dùng `formatISODate(new Date(iso))`, không `dayjs().format`).
- **File ảnh hưởng:** `lib/{group-by,cards,care,referrals,sales-report}.ts`, `components/{appointments,cards,tour,customers}`, `proxy.ts`, `lib/{auth,menu}.ts`, `lib/open-page.test.ts`, mọi `app/(app)/**/page.tsx`, `app/(app)/layout.tsx`, `app/banned/page.tsx`, `supabase/migrations/20261222150000_appointments_customer_index.sql`
- **Còn dở / ghi chú:** Migration ĐÃ chạy trên DB thật 22/12. Chưa thử bằng tài khoản thật (nhất là Master và tài khoản bị khoá). Số đo trên DB thật: phần nặng của truy vấn CSKH ~92 → 1,5 ms (lần đầu, chưa có cache: ~1.160 → 18 ms). Ảnh khách còn chậm (~700 ms / ảnh, link tạm 5 phút nên ít dùng lại cache), chưa đổi vì liên quan bảo mật.

### 2026-12-22 — Chờ tải trang và gọi API mượt hơn (openspec smooth-loading)
- **Thay đổi:** đổi ngày / bộ lọc thì giữ dữ liệu cũ và mờ dần thay vì đứng hình hoặc trống bảng; ô ngày đổi ngay; menu có chấm "đang mở"; khung xương trang hiện dần, đúng nhịp trang.
- **File ảnh hưởng:** `hooks/use-range-nav.ts`, `components/layout/{link-pending,app-shell,page}.tsx`, `components/common/data-table.tsx`, `app/globals.css`, `app/(app)/loading.tsx`, các trang lọc ngày và báo cáo
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. Prefetch menu vẫn tắt vì hạn mức Vercel, nên bấm menu vẫn chờ 1 lượt gọi server mới thấy khung xương.

### 2026-12-22 — Một kiểu tab, bộ lọc cho mọi trang; gọn Góp ý và Lịch nghỉ (openspec calm-filters-calendar)
- **Thay đổi:** lọc nhanh mọi trang dùng `FilterTabs` nằm trên hàng lọc; `Segmented` toàn app từ nền tím sang trung tính; hàng lọc cùng thứ tự và bề rộng (`.page-toolbar` ở `globals.css`); thanh nghỉ trên lịch bỏ vạch trái + ảnh, còn nền nhạt + chấm màu + tên; vòng tròn ngày nhỏ lại. Điện thoại: hàng lọc 2 cột, thẻ riêng cho góp ý và đơn nghỉ qua `DataTable.mobileCard`, nút ở đáy thẻ (nút chữ ở cột "actions" mặc định nằm góc phải, đè nội dung).
- **File ảnh hưởng:** `app/globals.css`, `components/layout/page.tsx`, `components/common/{filter-tabs,antd-provider,data-table,date-range-filter}.tsx`, các trang danh sách, `components/feedback/feedback-view.tsx`, `components/leave/*.tsx`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt.

### 2026-12-22 — Kiểm tra booking: gộp tin WA + IG của cùng khách (openspec booking-check)
- **Thay đổi:** trước đây AI chỉ đọc 1 hội thoại gắn với khách, nên khách hỏi IG rồi chốt ở WA bị báo ảo. Nay đọc thêm 6 số WA và IG có cùng SĐT (tin kênh khác tối đa 30 ngày trước lúc tạo lịch), ghi kênh ở bằng chứng. AI trả ngày khách chốt, mã tự so với ngày hẹn; "Ảo" phải được AI kết luận 2 lần; đọc được JSON hỏng của model.
- **File ảnh hưởng:** `lib/booking-check{,-server}.ts` (+ test), `lib/smax-{threads,messages,inbox}.ts`, `app/api/booking-check/route.ts`, `components/appointments/chat-bubbles.tsx`, `supabase/migrations/20261222110000_booking_checks_recheck.sql`
- **Còn dở / ghi chú:** chưa xem trên trình duyệt. SAU khi deploy mới chạy migration (đưa kết quả cũ chưa "Ổn" về "Chưa kiểm tra"). Đã chấm thử 55 booking thật, không ghi DB. Nút "Xem tin nhắn" vẫn chỉ mở hội thoại đang gắn. Ô tìm `keyword` của SMAX sót phần lớn khi tìm theo SĐT, đừng dùng. Model Beeknoee miễn phí không ổn định, ca khó vẫn đổi kết quả giữa các lần chạy.

### 2026-12-22 — Lịch OFF tự động duyệt (openspec leave-auto-approve)
- **Thay đổi:** đơn nghỉ đủ 3 điều kiện thì trigger DB duyệt ngay khi gửi: báo trước ≥ 3 ngày; không ai cùng bộ phận (gộp Leader) đã được duyệt nghỉ trùng ngày; tối đa 1 ngày T6 / T7 / CN mỗi tháng (T2–T5 không giới hạn). Không đủ → Chờ duyệt, ghi điều kiện chưa đạt (`review_flags`). Người duyệt nhận tin `leave_auto_approved` để biết. Đơn cũ giữ nguyên.
- **File ảnh hưởng:** `supabase/migrations/20261222100000_leave_auto_approve.sql`, `supabase/migrations/20261222100100_seed_leave_guide.sql` (hướng dẫn 3 thứ tiếng), `app/(app)/leave/actions.ts`, `components/leave/{leave-shared,my-leave-view,leave-approvals-view}.tsx`, `lib/notifications.ts` (+ test), `types/leave.ts`, `messages/*.json`, `docs/user-guide/leave-guide.*.md`
- **Còn dở / ghi chú:** 2 migration ĐÃ chạy trên DB thật 22/12 (nội dung hướng dẫn cũ lưu ở `~/lavian-backup/leave-guide-20261222.json`). Trước khi app deploy, đơn tự duyệt vẫn báo "chờ quản lý duyệt" và tin cho quản lý hiện trống. Luật đã thử 11 ca trong transaction hoàn tác, đều đúng. Chưa xem trên trình duyệt. Nhân viên vẫn không tự huỷ được đơn đã duyệt, kể cả đơn tự duyệt.

### 2026-12-21 — Trang Kiểm tra booking: AI đọc tin nhắn tìm booking ảo (openspec booking-check)
- **Thay đổi:** tab trong Quản lý đặt lịch (`/customers/bookings/check`), chỉ Telesales Leader và quản trị viên (`telesales.view`). AI (Beeknoee, model miễn phí) đọc tin SMAX quanh lúc tạo lịch (20 tin trước đó + mọi tin sau, gộp 5 booking mỗi request vì giới hạn 30 request / phút), xếp Ảo / Cần hỏi lại / Ổn, kèm nguyên nhân và tin làm căn cứ. Leader tự kết luận Thật / Ảo; không đổi trạng thái lịch hay KPI. SĐT, email, link được che trước khi gửi.
- **File ảnh hưởng:** `supabase/migrations/20261221150000_booking_checks.sql`, `lib/booking-check{,-server}.ts`, `app/api/booking-check/`, `app/(app)/customers/bookings/check/`, `components/appointments/booking-tabs.tsx`, `components/customers/booking-check-view.tsx`, `lib/{menu,smax-messages}.ts`, `messages/*.json`
- **Còn dở / ghi chú:** Migration ĐÃ chạy trên DB thật 21/12. PR #265, #266 đã merge. Người dùng chốt 21/12: lọc được cả ngày hẹn (mặc định) lẫn ngày tạo; khách chưa chốt ngày = Ảo. Migration `20261221170000_booking_checks_verdicts.sql` ĐÃ chạy trên DB thật 21/12. Chưa xem trên trình duyệt, chưa thử hội thoại thật. Cần thêm `BEEKNOEE_API_KEY` vào Vercel. SMAX chỉ trả tối đa 20 tin mỗi lần dù xin 30; lấy tin cũ hơn bằng `before=<giờ>`.

### 2026-12-21 — Xoá mềm 1 lịch hẹn trùng (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** khách có 2 lịch cùng ngày 21/12 (11:27 và 15:50, đều Confirmed, Chưa đến). Người dùng chọn xoá lịch 11:27: đặt `deleted_at` bằng SQL trên DB thật.
- **File ảnh hưởng:** không có mã nguồn.
- **Còn dở / ghi chú:** khôi phục: đặt `deleted_at = null` cho `clinic_appointments` id `0865172d-8677-41a6-a1f4-7ab7b4dc8dce`.

### 2026-12-21 — Sửa dữ liệu thẻ ALIS0028 / 0162 / 0163 (một hoá đơn chung)
- **Thay đổi:** sửa thẳng trên DB thật, người dùng đã duyệt. ALIS0028: dòng VIP thành Natural Soft Brow 4,95tr (đã trừ 5% giới thiệu = 550k), thêm Nano Lip 5tr và Laser 0đ, thu 9,45tr quẹt thẻ ngày 5/12, công nợ 0; tour 5/12 = laser + môi, tour mày dự kiến 28/12. ALIS0162, 0163: ngày thu 17/12 về 5/12.
- **File ảnh hưởng:** không có mã nguồn.
- **Còn dở / ghi chú:** không gán người giới thiệu cho ALIS0028 vì 5% đã trừ vào giá (gán thêm là trả hai lần). Còn thiếu: ảnh thanh toán, Master nhận 2 tour 5/12, kết quả kiểm tra 28/12 (phun hay laser tiếp).

### 2026-12-21 — Thẻ VIP mày + môi tự chia đôi giá khi tính công Master (openspec vip-card-auto-split)
- **Thay đổi:** Hàm `net_price`: thẻ CRM có VIP mày + DV môi (nhóm `bibir`), đúng 1 dòng giá 0 → giá sau voucher của cặp chia đôi; cả 2 dòng có giá thì giữ nguyên. Kèm sửa voucher bị bỏ qua khi mọi dòng gốc giá 0. Giá ghi trên thẻ, tổng thẻ, công nợ không đổi.
- **File ảnh hưởng:** `supabase/migrations/20261221100000_vip_net_price_split.sql`, `openspec/changes/vip-card-auto-split/`
- **Còn dở / ghi chú:** Nhân viên xác nhận 21/12: mọi giá VIP chia đôi, môi 0 là do chưa biết cách nhập. Migration ĐÃ chạy trên DB thật 21/12 (9 thẻ đổi: 6 VIP + ALIS0036, 0078, 0079 do voucher). Chưa xem trang Tour trên trình duyệt. Không cần deploy.

### 2026-12-21 — Huỷ 2 thẻ demo ALIS0033, ALIS0034 (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** Trên DB thật, theo yêu cầu người dùng: huỷ 2 thẻ (`cancelled_at`) và xoá mềm 5 tour của thẻ. Cả hai chưa thu tiền, chưa có tour xác nhận. Làm thẳng trên DB vì ALIS0033 có tour đã có Master nhận, nút huỷ trên app chặn.
- **File ảnh hưởng:** không có (chỉ dữ liệu).
- **Còn dở / ghi chú:** Người dùng chọn chỉ xoá thẻ: 2 khách, lịch hẹn và voucher demo vẫn còn. `cancelled_by` để trống.

### 2026-12-19 — Chăm sóc khách hàng: nhớ bộ lọc nhân viên
- **Thay đổi:** `/care/cards` nhớ lựa chọn lọc nhân viên gần nhất của từng tài khoản (cookie `care_owner_<id>`, theo trình duyệt). Telesales chưa chọn gì vẫn mặc định thấy khách của mình. Lý do: Angel vừa Telesales vừa CSKH, mỗi tài khoản chỉ 1 bộ phận; Telesales đã đủ quyền CSKH nên giữ nguyên bộ phận.
- **File ảnh hưởng:** `lib/care.ts` (+ test), `components/care/care-cards-table.tsx`, `app/(app)/care/cards/page.tsx`
- **Còn dở / ghi chú:** Chưa xem trên trình duyệt. "Hoàn thành treatment" đang tính theo từng buổi; chưa có mục riêng cho khách xong cả liệu trình.

### 2026-12-19 — Sales Management: mặc định Hôm nay, chấm khách lên đầu tên
- **Thay đổi:** Máy tính cũng mặc định lọc Hôm nay như tablet / điện thoại (mở theo `?customer=` vẫn hiện mọi ngày). Chấm chuyển ra trước tên, canh giữa theo dòng tên: xanh = khách mới, cam = khách cũ (đã đến trước lịch đó); áp cho cả bảng và thẻ điện thoại.
- **File ảnh hưởng:** `components/appointments/{appointments-manager,appointment-board,status-tags}.tsx`, `lib/appointments.ts` (chú thích), `messages/{vi,en,id}.json`
- **Còn dở / ghi chú:** Chưa xem trên trình duyệt.

### 2026-12-19 — Báo cáo SMAX: thêm Tổng đặt lịch và Tỉ lệ đến / đặt lịch theo Telesales
- **Thay đổi:** Bảng "Chuyển đổi theo Telesales" thêm 2 cột: Tổng đặt lịch (`booking`) và Tỉ lệ đến / đặt lịch (`bookingShowUp / booking`), cả desktop và điện thoại. `bookingShowUp` = khách đặt lịch trong kỳ và đã đến trong kỳ, không tính khách chỉ có tag Purchase. Đối chiếu 1–19/12: 289/367 khách đến chỉ có Purchase, ~188 là khách cũ (đúng lời nhân viên), ~101 chưa khớp; 69 khách trong 289 có lịch CRM gần ngày đến mà thiếu tag Booking.
- **File ảnh hưởng:** `lib/smax-inbox.ts` (+ test), `components/customers/smax-report-tables.tsx`, `messages/{vi,en,id}.json`, `openspec/changes/smax-conversion-by-staff/`
- **Còn dở / ghi chú:** Chưa xem trên trình duyệt. Cần nhắc nhân viên gắn đủ Booking + Purchase cho mọi khách có đặt lịch.

### 2026-12-19 — Cập nhật bảng giá dịch vụ theo PDF mới
- **Thay đổi:** Sales chốt: `services.price` lưu **Harga Normal làm tròn lên** (2.999K → 3.000K). Harga Final đã gồm voucher 500K, không trừ thêm. Eyeliner không có khuyến mãi. Đổi giá 5 dịch vụ: Shading 3tr, Micro 12tr, 9D + Shading 15tr, VIP 23tr, Collagen Lip 6tr. Tách "Hairstroke 6D" thành 6D Classic (4tr) và 6D Mix (7tr), ngừng bán tên cũ. Thẻ đã bán giữ nguyên giá và tên.
- **File ảnh hưởng:** `supabase/migrations/20261219100000_service_prices_update.sql`
- **Còn dở / ghi chú:** Migration ĐÃ chạy trên DB thật 19/12 (qua Supabase MCP, theo yêu cầu người dùng). PDF còn 2 số nghi gõ nhầm, không ảnh hưởng CRM: Lipstick Effect Final 2.999K, Open Eyelids Promo 740K.

### 2026-12-18 — Leader Telesales: bỏ tiêu đề, bộ lọc ngày + Làm mới cùng 1 hàng
- **Thay đổi:** Bỏ `PageHeader` "Leader Telesales"; ô chọn ngày và nút Refresh chung 1 hàng (điện thoại: ô ngày giãn hết chỗ, nút chỉ còn icon). Phễu : Xu hướng = 2 : 8 (từ màn lg). Đối chiếu booking T12 CRM ↔ SMAX (chỉ đọc, không đổi dữ liệu): CRM 320 khách, SMAX 278, khớp ~222–241; ~35 khách có tag booking SMAX mà không có lịch CRM, ~50 có lịch CRM mà SMAX không còn tag booking (đa số chỉ còn `purchase`).
- **File ảnh hưởng:** `components/reports/telesales-report-view.tsx`
- **Còn dở / ghi chú:** Chưa xem trên trình duyệt. Chờ nhân viên trả lời có gỡ tag booking khi khách đến không.

### 2026-12-18 — Báo cáo SMAX: thêm 4 Telesales mới (Ica, Ken, Nanda, Caca)
- **Thay đổi:** Từ 08–09/12 SMAX có 4 tag tên mới chưa nằm trong `INBOX_STAFF` nên booking của họ rơi vào "Chưa gán Telesales" (tháng 12: 74/278). Thêm `ica`, `ken`, `nanda`, `caca` → "Chưa gán" còn 19 booking (thật sự không có tag tên). Đã giải thích cho người dùng: Khách đến (tag `purchase` gắn trong kỳ) > Booking là đúng định nghĩa — tháng 12 có 250/323 khách đến không có tag booking (phần lớn vãng lai, số WA …1791), 19 khách đặt từ tháng 11.
- **File ảnh hưởng:** `lib/smax-inbox.ts`
- **Còn dở / ghi chú:** Telesales đổi người thì nhớ sửa `INBOX_STAFF`. Ý tưởng chưa làm: tách thẻ Khách đến thành "từ booking" và "vãng lai".

### 2026-12-17 — Xoá mềm 4 lịch hẹn trùng theo trả lời của nhân viên
- **Thay đổi:** Nhân viên chọn xoá 2b, 3a, 4a, 5b trong danh sách 5 khách có lịch trùng → đặt `deleted_at` cho 4 lịch "Chưa đến" (Maryam 13/12 09:05, nita 05/12 09:36, Yesinta 14/12 10:30, Zeeta Ruth 14/12 16:17) bằng SQL. Trigger ghi 4 dòng `delete` vào `clinic_appointment_logs` và gửi 6 thông báo "lịch bị huỷ". Không đổi code.
- **File ảnh hưởng:** chỉ dữ liệu `clinic_appointments` (không có file code)
- **Còn dở / ghi chú:** Linda (14/12 12:00 và 12:30) nhân viên chưa trả lời, còn cả 2 lịch. nita: nhân viên nói khách đã đến 13/12 nhưng lịch 13/12 15:01 vẫn "Chưa đến" → cần nhân viên check-in trên giao diện. Khôi phục: đặt lại `deleted_at = null` theo id trong log. Còn ~37 khách trùng khác chưa xử lý.

### 2026-12-17 — Tab Chờ nhận (Waiting) của Master có lọc ngày
- **Thay đổi:** Tab Chờ nhận ở trang Tour (KTV) thêm `DateRangePicker`, lọc tại chỗ theo `tour_date` (tour chờ nhận vẫn tải mọi ngày, tối đa 200). Mặc định trống = hiện tất cả; số trên nhãn tab vẫn là tổng. Tab Tour của tôi giữ lọc qua URL như cũ.
- **File ảnh hưởng:** `components/tour/tour-view.tsx`
- **Còn dở / ghi chú:** Hoa hồng Master theo tiền đã thu (thay giá dòng thẻ) đang tạm gác, chờ chủ dự án chốt: tháng 12 chỉ 3/58 tour trên thẻ chưa thu đủ, tổng giảm ~185.500 Rp; vướng `commission-period-lock` vì số tháng cũ sẽ đổi khi khách trả thêm. Chưa thử trên trình duyệt.

### 2026-12-17 — Tạm ẩn Báo cáo Sales
- **Thay đổi:** Cờ `SALES_REPORT_HIDDEN = true` trong `lib/menu.ts`: mục Báo cáo Sales (`/cards/report`) biến khỏi menu của mọi người, kể cả quản trị viên, và gõ thẳng địa chỉ cũng bị proxy chặn (cùng luật `canOpenPath`). Code trang / báo cáo giữ nguyên.
- **File ảnh hưởng:** `lib/menu.ts`, `lib/menu.test.ts`
- **Còn dở / ghi chú:** Mở lại: đổi cờ về `false`, test tự khớp. Chưa thử trên trình duyệt.

### 2026-12-17 — Thẻ tour của Master hiện 4 số cuối SĐT sau tên khách
- **Thay đổi:** Thẻ tour trên điện thoại (cả tab Chờ nhận và Tour của tôi) hiện `Tên · 1234` (4 số cuối SĐT, chữ màu phụ) để phân biệt khách trùng tên. SĐT đã có sẵn trong `TOUR_FIELDS`, không đổi truy vấn.
- **File ảnh hưởng:** `components/tour/tour-view.tsx`
- **Còn dở / ghi chú:** Bảng PC của Master vẫn hiện SĐT đầy đủ như cũ (`CustomerCell`). Chưa thử trên trình duyệt.

### 2026-12-17 — Hỏi lại khi tạo lịch trùng ngày
- **Thay đổi:** Lịch "bị double" do nhân viên tạo lịch mới cho khách đã có lịch trong ngày (DB có 26 khách trùng cùng ngày, 16 khách có 2 lịch Chưa đến khác ngày). `createAppointment` thêm tham số `allowSameDay`: khách có sẵn đã có lịch chưa Huỷ / Đổi lịch cùng ngày (UTC+7) → trả `sameDay` (giờ các lịch), form hiện `modal.confirm` "Vẫn tạo". Chỉ hỏi, không chặn hẳn. Spec `appointments-status` thêm scenario.
- **File ảnh hưởng:** `app/(app)/appointments/actions.ts`, `components/appointments/create-appointment-drawer.tsx`, `messages/{vi,en,id}.json`, `openspec/specs/appointments-status/spec.md`
- **Còn dở / ghi chú:** Lịch trùng cũ chưa xoá: chờ nhân viên chọn lịch cần xoá (đã soạn tin tiếng Indo cho 5 khách Linda, Maryam, nita, Yesinta, Zeeta Ruth). Sửa giờ lịch cũ sang ngày đã có lịch thì chưa hỏi. Chưa thử trên trình duyệt.

### 2026-12-17 — Master không xem hồ sơ khách 360° ở trang Tour; bấm cả thẻ tour để xem thẻ
- **Thay đổi:** Trang Tour của Master (KTV), cả điện thoại lẫn bảng PC: tên khách chỉ là chữ, bấm không mở hồ sơ 360° nữa. CSKH / quản trị viên vẫn bấm tên mở hồ sơ như cũ. Trên điện thoại, cả 2 tab (Chờ nhận, Tour của tôi): bỏ nút "Xem thẻ" / "Thẻ · Bán thêm", bấm cả thẻ tour là mở thẻ liệu trình (`TourCardShell`); chỉ còn nút "Nhận tour" / "Chi tiết tour", cỡ nút thường thay cho cỡ lớn. Xoá 2 khoá i18n `tour.cardUpsell`, `tour.cardView`.
- **File ảnh hưởng:** `components/tour/tour-view.tsx`, `messages/{vi,en,id}.json`
- **Còn dở / ghi chú:** Chỉ bỏ ở giao diện. `getCustomer360` vẫn cho Master gọi (quyền `tour.view` nằm trong `C360_OPEN`); nếu cần chặn hẳn thì chặn ở server action.

### 2026-12-17 — Báo cáo Sales chỉ còn số liệu tổng hợp
- **Thay đổi:** Chủ dự án chốt: trang báo cáo chỉ hiện thẻ số, bảng, biểu đồ; không liệt kê khách / thẻ. Bỏ "Thẻ còn nợ" và "Đã đến mà chưa mua" khỏi `/cards/report` cùng phần tính, truy vấn khách, hồ sơ 360° đi kèm. Công nợ vẫn là thẻ số và cột bảng Sales.
- **File ảnh hưởng:** `lib/sales-report.ts` (+ test), `app/(app)/cards/report/`, `components/reports/sales-report-view.tsx`, `messages/*.json`, `openspec/changes/sales-report/`.
- **Còn dở / ghi chú:** Không có migration. Cần danh sách khách nợ thì xem ở trang Thẻ liệu trình.

### 2026-12-17 — Menu đúng theo từng vai trò (openspec menu-by-role, cùng PR với Báo cáo Sales)
- **Thay đổi:** Cây menu + luật hiện gom về `lib/menu.ts`; proxy chặn đường dẫn bằng đúng luật đó (`canOpenPath`, thay `ADMIN_PATHS`). Người không phải quản trị viên: 1 danh sách, không còn nhóm "Quản trị"; không có quyền trang cha mà chỉ còn 1 mục con thì mục con đứng riêng (Sales thấy "Lịch sử bán thêm", không thấy "Tour"). Quản lý khách hàng, Quản lý đặt lịch, Báo cáo SMAX cần `customers.edit` nên Sales Leader không còn thấy.
- **File ảnh hưởng:** `lib/menu.ts` (+ test từng bộ phận), `lib/permissions.ts`, `proxy.ts`, `components/layout/app-shell.tsx`, `app/(app)/layout.tsx`, `app/(app)/customers/smax-report/page.tsx`, `messages/*.json`.
- **Còn dở / ghi chú:** Thêm trang mới thì thêm vào `lib/menu.ts` + icon ở `app-shell.tsx`. Chưa xem trên trình duyệt bằng tài khoản từng bộ phận.

### 2026-12-17 — Báo cáo Sales, hoa hồng tính cho Sales trên lịch (openspec sales-report)
- **Thay đổi:** Trang mới `/cards/report` (menu dưới Báo cáo): giá trị thẻ bán, đã thu, số thẻ, tỉ lệ chốt, bán thêm, công nợ; bảng từng Sales; thẻ còn nợ; khách đến mà chưa mua; cảnh báo lịch quá ngày còn Chưa đến. Quản trị viên và Sales Leader xem cả team, Sales chỉ xem số của mình. Chủ dự án chốt 17/12: tiền của thẻ tính cho Sales trên lịch, không có thì người tạo thẻ (bỏ quyết định 22/11 "người tạo thẻ"); trang Báo cáo tính hoa hồng theo cùng hàm `cardSeller`.
- **File ảnh hưởng:** `lib/sales-report.ts` (+ test), `app/(app)/cards/report/`, `components/reports/sales-report-view.tsx`, `app/(app)/reports/actions.ts`, `components/layout/app-shell.tsx`, `app/(app)/layout.tsx`, `messages/*.json`.
- **Còn dở / ghi chú:** Không có migration. typecheck, lint, test sạch; chưa xem trên trình duyệt. Sales trên lịch vẫn sửa được sau khi bán, hoa hồng đổi theo (17/12: chưa có lần nào). Tỉ lệ chốt còn cao giả vì 138 lịch tháng 12 quá ngày chưa cập nhật (`close-overdue-visits`).

### 2026-12-16 — Status khách tự động theo lịch hẹn, tiền cọc, thẻ (openspec auto-customer-status)
- **Thay đổi:** Hàm DB `customer_auto_stage` + trigger `customers_auto_stage` giữ Status không thấp hơn dữ liệu thật: có thẻ → Đã mua, lịch đã đến → Đã đến, có cọc → Đã đặt cọc, lịch chờ từ hôm nay → Đã đặt lịch. Form cũ lưu lại không kéo lùi được; Đã đến / Đã mua không chọn tay. Bán thẻ → lịch hôm đó thành Đã đến (gửi ShowUp); xác nhận tour → lịch cùng ngày thành Đã thực hiện. Form khách CRM chỉ chọn Đang tư vấn / Tiềm năng / Cân nhắc, thêm ô Tiền cọc. Lead-form: chọn ngày hẹn hoặc nhập cọc thì Status tự chuyển. Bỏ `convertPotentialCustomer`. **Huỷ thẻ KHÔNG đổi Status** (chủ dự án chốt).
- **File ảnh hưởng:** `supabase/migrations/20261216140000_auto_customer_stage.sql`, `supabase/checks/customer-stage.sql`, `lib/customer-options.ts` (+ test), `types/customer.ts`, `app/(app)/{customers,appointments,cards}/actions.ts`, `app/lead-form/actions.ts`, `components/customers/{customer-dialog,potential-manager}.tsx`, `components/lead-form/lead-form.tsx`, `messages/*.json`.
- **Còn dở / ghi chú:** Migration `20261216140000` ĐÃ chạy trên DB thật 16/12, số khách theo Status, số lịch và tổng cọc không đổi; PR #255. Đã thử 13 kịch bản trên DB thật trong transaction tự huỷ; typecheck, lint, test sạch; chưa xem trên trình duyệt. PR đã gộp, lên production 16/12. 3 khách thấp hơn dữ liệu ĐÃ sửa (2 lên Đã đặt cọc, 1 lên Đã mua). Khách lệch còn chờ duyệt: 24 Đã mua không thẻ, 9 Đã đến không có lịch đến, 33 Đã đặt cọc thiếu số tiền, 1 lịch quên bấm Đã đến.

### 2026-12-16 — Tạm tắt dữ liệu Google Sheet cũ (openspec hide-sheet-data, PR #253, đã lên production)
- **Thay đổi:** Nhân viên nhập khách thì bị báo số đã có / khách đã có thẻ do dữ liệu sheet. Chủ dự án chốt tạm tắt, coi như chưa nhập: cờ `SHEET_ENABLED = false` ở `lib/sheet-data.ts`. Danh sách, ô tìm, ô chọn khách, hồ sơ 360°, cảnh báo thẻ sheet, ghi chú "[Sheet]", báo cáo và kiểm tra trùng số đều bỏ qua dòng có `sheet_ref`; ẩn công tắc và ô chọn nguồn báo cáo. Migration: 18 khách sheet đã có lịch / thẻ CRM thành khách CRM; index số điện thoại và index lịch cùng giờ chỉ tính dòng CRM; CSKH không tính lịch sheet là đã hẹn. Không xoá dữ liệu.
- **File ảnh hưởng:** `lib/sheet-data.ts` (+ test), `lib/sheet-data-server.ts`, `lib/customers.ts`, `app/lead-form/actions.ts`, trang khách / lịch hẹn / báo cáo, `components/layout/app-shell.tsx`, `supabase/migrations/20261216100000_hide_sheet_data.sql`.
- **Còn dở / ghi chú:** Migration `20261216100000` ĐÃ chạy trên DB thật 16/12 (chưa sao lưu cả DB vì máy thiếu `pg_dump`; `sheet_ref` cũ của 18 khách suy lại được từ số điện thoại: `cust:` + số bỏ 0 đầu); `checks/money.sql` sạch. Chưa thử bằng tài khoản nhân viên. Lịch sắp tới chỉ có ở sheet phải nhập lại trên CRM. Trước khi bật lại sheet phải gộp khách trùng số và huỷ thẻ nhập trùng, xem `design.md` của change.

### 2026-12-16 — Dọn lịch hẹn trùng (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** Xoá mềm 3 lịch nhập trùng, Chưa đến, không gắn thẻ; sửa ngày 1 lịch cho khớp ngày thẻ, khoản thu và tour. Trạng thái lịch tính theo từng lần đến: làm xong lần này mà chưa dặm vẫn chọn Đã thực hiện.
- **File ảnh hưởng:** không có (chỉ dữ liệu; có trong `clinic_appointment_logs`).
- **Còn dở / ghi chú:** Giao diện chưa có nút xoá lịch.

### 2026-12-15 — Nút đổi dịch vụ / giá trên thẻ đã bán (openspec card-item-change)
- **Thay đổi:** Mỗi dòng dịch vụ của thẻ có nút bút chì (quyền `cards.edit`): đổi dịch vụ trong cùng nhóm và đổi giá, đến khi Master nhận tour. Tour chưa ai nhận đổi dịch vụ theo, giữ ngày. Không giảm giá dưới số đã thu. Tour đã tới ngày thì hỏi "Khách đã làm dịch vụ cũ chưa?", đã làm thì không cho đổi. Lịch sử thẻ ghi dịch vụ và giá cũ → mới. Phần này tách khỏi `card-sale-correction`.
- **File ảnh hưởng:** `supabase/migrations/20261215100000_card_item_change.sql`, `app/(app)/cards/actions.ts`, `lib/cards.ts` (+ test), `components/cards/edit-item-button.tsx`, `components/cards/card-drawer.tsx`, `messages/*.json`.
- **Còn dở / ghi chú:** Migration `20261215100000` ĐÃ chạy trên DB thật 15/12 (thử 8 ca trong giao dịch hoàn tác trước; `checks/money.sql` sạch sau khi chạy). typecheck, lint, test sạch; chưa thử trên trình duyệt.

### 2026-12-15 — Rà thẻ báo sai tiền, khách nâng cấp kỹ thuật (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** Trên DB thật, theo hoá đơn tiệm gửi: xoá khoản 200.000 ghi trùng cọc ở ALIS0107 (còn phải thu 2.800.000); ALIS0052 giữ nguyên. Giá trị sau voucher: ALIS0100 Micro Hairstroke 5.000.000; ALIS0110 và ALIS0115 Hairstroke 9D 4.000.000; ALIS0106 Ombre 2.500.000; ALIS0119 Ombre + Laser 2 buổi 2.500.000 (giá gộp ở dòng Ombre, dòng Laser = 0). Tạo mã voucher 500.000 cho ALIS0106, ALIS0119. Tour chưa có Master của dịch vụ cũ xoá mềm rồi tạo lại cùng ngày. Không gửi Meta, không tính upsale.
- **File ảnh hưởng:** không có (chỉ dữ liệu; có trong `card_audit`).
- **Còn dở / ghi chú:** Đã ghi các khoản thu thêm là chuyển khoản (mặc định theo yêu cầu, chưa đối chiếu ảnh hoá đơn; ghi chú khoản thu có "Metode default: transfer"): ALIS0100 2.500.000, ALIS0106 1.500.000, ALIS0110 1.000.000, ALIS0115 2.500.000 + cọc 100.000 ngày 29/11 (khoản tiền mặt 1.500.000 giảm còn 1.400.000), ALIS0119 2.500.000. Cọc ALIS0110 đổi ngày 13/12 → 12/12. Cả 5 thẻ đã thu đủ. Tạo thẻ ALIS0134 ngày 11/12 (Hairstroke 9D, sau voucher 4.000.000, đã thu đủ; tour 11/12 còn dự kiến; người bán gắn theo tiệm báo). Ghi tiền quá khứ bằng SQL: trigger đặt `paid_at = now()` khi không phải admin → phải sửa `paid_at` sau khi thêm. Nút đổi dịch vụ: xem mục trên.

### 2026-12-14 — Khoản thu tự lưu trước khi kịp tải ảnh + thêm ảnh sau khi lưu (openspec payment-wait-for-photos, payment-add-photos; PR #251 đã merge)
- **Thay đổi:** Ô Thu tiền trong thẻ: bỏ Enter / "Go" để lưu (thêm ở ce52a1b), chỉ lưu khi bấm nút; nút chờ ảnh tải xong. Form lead và form khách cũng chờ ảnh chuyển khoản tải xong. Mỗi khoản thu đã lưu có nút "Thêm ảnh" (quyền `cards.edit`, thẻ còn hiệu lực), đi qua RPC `add_card_payment_images` chỉ nối thêm ảnh; Lịch sử thao tác ghi `paymentPhotos`.
- **File ảnh hưởng:** `supabase/migrations/20261214120000_card_payment_add_images.sql`, `app/(app)/cards/actions.ts`, `lib/cards.ts`, `components/cards/card-drawer.tsx`, `components/tour/photo-field.tsx`, `components/common/image-upload.tsx`, `components/lead-form/lead-form.tsx`, `components/customers/customer-dialog.tsx`, `messages/*.json`.
- **Còn dở / ghi chú:** Migration `20261214120000` ĐÃ chạy trên DB thật 14/12 (thử quyền, thẻ huỷ, thẻ sheet, quá 30 ảnh trong giao dịch hoàn tác trước). typecheck, lint, test sạch; chưa thử trên trình duyệt. 58/90 khoản thu nhập tay đang không có ảnh.

### 2026-12-14 — Nâng cấp dịch vụ thẻ ALIS0100 (sửa tay dữ liệu, không đổi mã)
- **Thay đổi:** Trên DB thật, dòng Ombre 3.000.000 → Micro Hairstroke 5.000.000 (giữ voucher 500.000, không tính upsale, không gửi Meta). Tour 12/12 cũ chưa có Master nên xoá mềm, tạo lại tour cùng ngày với dịch vụ mới (`tours_card_guard` chặn đổi thẳng `service_id`). Thẻ còn phải thu 2.000.000.
- **File ảnh hưởng:** không có (chỉ dữ liệu; có trong `card_audit`).
- **Còn dở / ghi chú:** Tiệm cần thu thêm 2.000.000 và chốt ngày làm. App vẫn chưa có nút đổi dịch vụ trên thẻ đã bán — xem openspec `card-sale-correction` (đề xuất hiện chỉ cho sửa dòng chưa có tour thật, ca này đã có tour Chờ nhận).

### 2026-12-14 — Dọn thẻ sheet trùng, cảnh báo lỗi, gọn mã, 6 spec nền (PR #250 đã merge)
- **Thay đổi:** Sửa 3 thẻ CRM nhập thiếu phần khách trả trước (`dedupe-20261214-3.sql`): ALIS0059 +200.000, ALIS0062 +100.000, BIBIR0066 +500.000 (nâng giá dịch vụ + ghi bù khoản thu), huỷ SH01729, SH01732, SH01677, SH01725; tiền thu tháng 12 còn 460.500.000, tháng 11 còn 1.061.575.000. Ghi bù khoản thu 10.000.000 cho ALIS0064 và huỷ 3 thẻ sheet SH01962, SH01724, SH01726 (`dedupe-20261214-2.sql`). Huỷ 24 thẻ sheet trùng thẻ CRM trên DB thật (tiền thu sheet tháng 12: 266.750.000 → 172.450.000 Rp). Thêm tài khoản quảng cáo RAPI - 01 (chủ dự án xác nhận là của LAVIAN). Lỗi server ghi log `[app] CODE`; CI GitHub; `money.sql`; `db-dump.ps1`; SĐT thật trong repo thay bằng số giả; video hướng dẫn ra khỏi git. Tách form tạo lịch, form khách ra file riêng; `/tour` không tải toàn bộ khách; danh sách khách không tải hội thoại. Viết 6 spec nền, lưu trữ 103 change, xoá 6 change bỏ dở, rút memory bank.
- **File ảnh hưởng:** `lib/{auth,marketing}.ts`, `lib/errors/`, `components/{appointments,customers,tour}/`, `app/(app)/{tour,customers,documents,feedback,leave}/`, `types/`, `scripts/`, `supabase/checks/`, `.github/workflows/ci.yml`, `openspec/`, `memory-bank/`.
- **Còn dở / ghi chú:** openspec/, memory-bank/, docs/analysis và `dedupe-20261214.sql` chỉ để trên máy (repo công khai). Migration `20261214100000_phone_digits_validate.sql` ĐÃ chạy trên DB thật 14/12. `FB_TOKEN` trên máy hết hạn 05/12 nên chưa xác nhận token đọc được RAPI - 01: sau khi lên, mở `/marketing` kiểm. Chưa bấm thử giao diện trên trình duyệt. CI chạy lần đầu ở PR #250: đạt.

### 2026-12-14 — Sửa chuông thông báo không nhận tin ngay (PR #250 đã merge)
- **Thay đổi:** trang mở kênh realtime trước khi nạp xong phiên đăng nhập → đăng ký không kèm token, DB từ chối (`invalid column for filter user_id`), chuông im tới khi phiên được làm mới. Nay chờ `supabase.realtime.setAuth()` rồi mới mở kênh. Kênh realtime mới nào cũng phải làm vậy.
- **File ảnh hưởng:** `components/layout/notification-bell.tsx`; openspec `notification-bell-auth`.
- **Còn dở / ghi chú:** đã thử với máy chủ realtime giả, chưa thử bằng tài khoản thật. Sau khi lên production: kiểm log DB hết lỗi trên (trước đó 47 lần/ngày).

### 2026-12-12 — Dùng tiếp thẻ sheet · siết quyền sửa dữ liệu · sửa số liệu báo cáo (PR #249, đã merge và lên production 12/12; cả 4 migration ĐÃ chạy trên DB thật)
- **Thay đổi:** (1) `sheet-card-adoption`: nút "Dùng tiếp thẻ này" (RPC `adopt_sheet_card`, trừ cọc đã ghi ở sheet), cảnh báo khi bán thẻ cho khách có thẻ sheet trong 60 ngày. (2) `rls-tighten-sales-tour`: ghi chú đóng dấu người ghi ở DB, sửa địa chỉ qua RPC `set_customer_address`, chỉ `customers.edit` sửa bảng khách, nhật ký sửa khách vào `card_audit`, khoá người dùng thì khoá luôn Auth, đăng nhập chỉ nhớ email, header bảo mật. (3) `report-kpi-truth`: phễu Tin nhắn → Data → Đặt lịch → Đã đến → Mua + tỉ lệ chốt; ROAS đổi VND → IDR theo `IDR_TO_VND`; báo dữ liệu sheet bị ẩn; nút Nguồn ở Báo cáo Telesales; thẻ Data ở /customers không cộng thêm khách sheet; hết giờ chờ 15 giây cho SMAX / Facebook / Pancake / Google; Marketing tối đa 92 ngày; cảnh báo token còn ≤ 5 ngày; bảng `meta_events` + nút Gửi lại; khách tạo tay cũng gửi Lead.
- **File ảnh hưởng:** `supabase/migrations/202612121{4,5,6,7}0000_*.sql`, `lib/{kpi,reports,currency,marketing,meta-capi,meta-customer,token-expiry,pancake,smax-*}.ts`, `lib/supabase/admin.ts`, `app/(app)/{cards,appointments,customers,marketing,reports,users,documents}/`, `components/{cards,appointments,reports,marketing,customers,users}/`, `next.config.ts`, `messages/*.json`.
- **Còn dở / ghi chú:** Đã chạy `…140000`, `…150000`, `…170000`. Phần 2 `…160000` đã chạy 12/12 sau khi app lên production; cuối file có đoạn lệnh mở lại luật cũ. Chưa thử giao diện bằng tài khoản thật. `/lead-form` đang report-only, cần mở form trong SMAX xem Console lấy domain. Chờ sếp: thẻ Data chỉ đếm khách CRM?, có thêm tài khoản quảng cáo thứ ba không (đang tính GOMI 01 + RASA, đều VND), duyệt 27 thẻ nhập trùng. Người có `customers.edit` / `appointments.edit` vẫn sửa thẳng cột `notes` qua REST được; nhật ký khách chưa có màn xem.
