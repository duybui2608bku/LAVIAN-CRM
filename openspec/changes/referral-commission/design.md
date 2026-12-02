## Context

- Tiền chỉ nằm ở **thẻ liệu trình**: Đã thu = `deposit_used` + Σ `treatment_card_payments.amount` (âm = hoàn) − `refund_amount` (hoàn cả thẻ) — `cardMoney().collected` (`lib/cards.ts`). Thẻ đã huỷ không tính.
- Hoa hồng Sales 5% (`salesCommission`, `lib/reports.ts`) dùng đúng dòng tiền này, tính cho người tạo thẻ, xem theo kỳ ở Báo cáo, **không** theo dõi đã chi (trả cùng lương).
- Người giới thiệu là **người ngoài**, chi lẻ từng lần → cần biết **đã chi bao nhiêu, còn nợ bao nhiêu** → khác Sales: cần sổ chi.
- `customers.phone` unique, chỉ chữ số (`lib/phone.ts`: `normalizePhone`, `isValidPhone`).
- RLS theo key quyền `has_permission(...)`, admin = `is_admin()`.

## Goals / Non-Goals

**Goals:** gắn 1 người giới thiệu cho 1 khách; tính hoa hồng từ tiền thực thu của mọi thẻ khách đó; ghi lần chi; xem còn phải trả.

**Non-Goals (v1):** tỷ lệ riêng từng người; giới hạn thời gian / chỉ thẻ đầu; hoa hồng nhiều cấp; liên kết người giới thiệu với hồ sơ khách; ô ở lead form; xem theo kỳ; ảnh chứng từ chi; báo hoa hồng trong Báo cáo / 360°.

## Decisions

### D1. Gắn ở `customers.referrer_id`, không ở thẻ / lịch hẹn
Giới thiệu là nguồn gốc của khách, áp cho mọi thẻ về sau. Gắn ở thẻ phải nhập lại mỗi lần bán và có thể lệch người giữa các thẻ. (So sánh đầy đủ ở proposal.)

**Đánh đổi:** đổi người giới thiệu sẽ dời toàn bộ tiền thực thu của khách sang người mới. → Trigger `customers_referrer_guard`: khách đã có thẻ (chưa huỷ) mà `referrer_id` cũ **khác null** và đổi / gỡ → chỉ admin. Thêm lần đầu (cũ = null) không chặn — Sales hay biết khách được giới thiệu lúc bán thẻ.

### D2. Bảng `referrers` riêng, không dùng `customers`
Nếu bắt người giới thiệu là 1 khách: người ngoài (bạn bè, KOL) phải tạo hồ sơ khách giả → đếm sai số khách, phễu, KPI Telesales, có thể bắn Meta CAPI. Bảng riêng 4 cột là đủ. `phone` unique (đã normalize) để không tạo trùng; thêm người có SĐT đã có → trả người cũ (không ghi đè tên).

### D3. Tiền thực thu đọc qua RPC `referral_collected()` (security definer)
Người theo dõi hoa hồng (kế toán) có thể không có `cards.view`; đọc thẳng `treatment_cards` sẽ ra 0 mà không báo lỗi. RPC kiểm `has_permission('referrals.view')`, trả mỗi khách được giới thiệu (chưa xoá) 1 dòng:

```
customer_id, referrer_id, full_name, phone, stage, cards (số thẻ chưa huỷ),
collected = Σ (deposit_used + Σ payments.amount − coalesce(refund_amount, 0))  -- thẻ chưa huỷ
```
Công thức **phải khớp** `cardMoney().collected` — ghi comment 2 chiều ở cả SQL và `lib/cards.ts`.

### D4. Hoa hồng tính ở app, cộng dồn toàn thời gian
`lib/referrals.ts`:
```ts
export const REFERRAL_RATE = 0.05; // ponytail: 1 tỷ lệ chung — thêm cột referrers.rate khi sếp muốn tỷ lệ riêng
export function referralRows(referrers, collected, payouts) // → [{ referrer, customers, buyers, collected, commission, paid, owed }]
```
- `commission = round(collected × REFERRAL_RATE)`, `paid = Σ payouts`, `owed = commission − paid`.
- `owed < 0` (hoàn tiền sau khi đã chi) hiện đỏ — trừ vào lần chi sau, không tự xử lý.
- Toàn thời gian thay vì theo kỳ: "còn phải trả" chỉ đúng khi cộng từ đầu. Xem theo tháng thêm sau nếu cần.

### D5. Sổ chi `referral_payouts`: chỉ thêm, xoá chỉ admin
Giống thanh toán thẻ: không sửa; ghi sai → admin xoá, ghi lại. `amount > 0`, `paid_at default now()` (không có ô chọn ngày — ghi lúc chi). `created_by default auth.uid()`.

### D6. Quyền
| Bảng | select | insert | update | delete |
|---|---|---|---|---|
| `referrers` | `customers.view` / `customers.edit` / `referrals.view` | `customers.edit` / `referrals.edit` | `referrals.edit` | `referrals.edit` (FK restrict: còn khách / lần chi → không xoá được) |
| `referral_payouts` | `referrals.view` | `referrals.edit` + `created_by = auth.uid()` | — | admin |
| `customers.referrer_id` | theo policy khách hiện có (`customers.edit`) + trigger D1 | | | |

Module mới `referrals: ["view", "edit"]` trong `PERMISSION_MODULES` → tự có ở ma trận quyền bộ phận, route `/referrals` tự gác qua `moduleOfPath`. Migration **không** cấp sẵn cho bộ phận nào (admin tick ở /users).

### D7. Không có ở lead form
`/lead-form` công khai (không đăng nhập, đọc bằng admin client). Đưa danh sách người giới thiệu (tên + SĐT) vào đó = lộ dữ liệu. Telesales nhập ở drawer khách trong CRM. Action lưu của lead form **không** đụng `referrer_id`.

## UI (theo design system hiện có)

- **Drawer khách** (`CustomerDialog`): `Form.Item name="referrer_id"` dưới ô Telesales. antd `Select` `showSearch` + `allowClear`, option label "Tên · SĐT", lọc theo cả tên lẫn SĐT; `popupRender` thêm dòng cuối **"+ Thêm người giới thiệu"** → `Modal` nhỏ 2 ô (Tên bắt buộc, SĐT bắt buộc + `isValidPhone`) → action `createReferrer` → chọn luôn người vừa tạo. `ReferrerSelect` tự nạp danh sách (`listReferrers`, React Query key `["referrers"]`) → không phải truyền prop qua các trang.
- **Trang `/referrals`** — `<Page>` + `<PageToolbar>` (SearchInput tên/SĐT, nút Thêm) + `DataTable` 20 dòng/trang. Cột: Người giới thiệu (tên + SĐT, icon `PanelRightOpen` khi hover mở drawer) · Khách giới thiệu · Đã mua · Tiền thực thu · Hoa hồng · Đã chi · **Còn phải trả** (đỏ khi < 0). Tổng = 4 thẻ số trên bảng (Người giới thiệu · Hoa hồng · Đã chi · Còn phải trả), theo kết quả tìm.
- **Drawer người giới thiệu** (`AppDrawer`): đầu drawer 3 số Hoa hồng / Đã chi / Còn phải trả; form sửa Tên, SĐT, Ghi chú (`referrals.edit`); `Section` "Khách được giới thiệu" (tên, SĐT, `StatusTag` stage, số thẻ, tiền thực thu); `Section` "Chi hoa hồng": `MoneyInput` + ô ghi chú + nút Ghi chi (mặc định = còn phải trả nếu > 0), danh sách lần chi (ngày, số tiền, `staffLabel` người ghi, ghi chú, xoá = admin + `ConfirmAction`).
- Menu phẳng: **Người giới thiệu** (icon `Handshake`) cạnh Thẻ liệu trình.

## Risks / Trade-offs

- [Đổi người giới thiệu sau khi đã chi] → trigger D1 chỉ admin; admin tự cân đối bằng sổ chi.
- [Khách bị xoá mềm] → RPC bỏ khách `deleted_at` khác null → tiền của khách đó biến khỏi hoa hồng. Chấp nhận (xoá khách đã mua thẻ rất hiếm).
- [Công thức SQL lệch `cardMoney`] → test `lib/referrals.test.ts` chỉ kiểm phần app; ghi chú chéo 2 nơi, sửa `cardMoney` phải sửa RPC.
- [Tỷ lệ chưa chốt] → 1 hằng số, đổi không cần migration.

## Migration Plan

1. Chạy `20261202180000_referral_commission.sql` trên Supabase (sau `20261202160000_upsell_sales_split.sql`).
2. Deploy app.
3. Admin tick quyền `referrals.view/edit` cho bộ phận cần xem / ghi chi.
Rollback: gỡ code; cột/bảng mới để nguyên không ảnh hưởng.
