/**
 * Trợ lý CRM tra số liệu cho quản trị viên (openspec `assistant-admin-data`). File thuần, có test.
 * AI chỉ viết câu SELECT và câu trả lời có chỗ trống `{cột}`; số do mã điền từ kết quả DB nên AI không bịa hay chép nhầm số được,
 * và kết quả không phải gửi cho AI. Quyền chặn ở DB: migration `20261225210000_assistant_admin_data.sql`, đổi view thì sửa `SCHEMA`.
 */
import { formatFromIdr, type Money } from "./currency.ts";
import { CUSTOMER_OPTIONS } from "./customer-options.ts";
import { formatPct } from "./percent.ts";

export type DataLang = "vi" | "en" | "id";
type Messages = { [key: string]: string | Messages };
export type DataRow = Record<string, unknown>;
/** `answer`: câu mở đầu, điền từ dòng đầu. `row`: mẫu cho từng dòng khi kết quả là danh sách. `empty`: câu khi không có dòng nào. */
export type DataQuery = { sql: string; answer: string; row: string; empty: string };

const MAX_LINES = 20;
const COLUMN = /\{(\w+)\}/g;

const SCHEMA = `BẢNG (PostgreSQL, chỉ đọc; đã bỏ sẵn dòng đã xoá, thẻ huỷ, dữ liệu sheet cũ; cột ngày kiểu date theo giờ Việt Nam):
- cards: mỗi dòng 1 thẻ liệu trình đã bán. card_id, card_code, customer_id, sold_on, seller (Sales của thẻ), source (nguồn khách), is_combo (true = thẻ combo mày + môi, mã CB), services (tên dịch vụ, cách nhau dấu phẩy), value_idr (giá trị thẻ sau voucher), collected_idr (đã thu tới nay), due_idr (công nợ hiện tại), voucher_idr, refund_idr, refunded_on (null = chưa hoàn).
- cash: mỗi dòng 1 lần tiền nhận / hoàn, theo ngày nhận. day, entry ('deposit' cọc, kể cả khách chưa mua thẻ; 'payment' khoản thu ở thẻ; 'refund' hoàn, số âm), method ('cash','bank','card'; null với cọc và hoàn), amount_idr, card_code (null với cọc), customer_id, seller (null = cọc chưa trừ vào thẻ nào), is_estimated_day (true = cọc cũ, ngày ước tính).
- money: chỉ dùng tính hoa hồng Sales. Như cash nhưng cọc tính vào ngày bán thẻ. day, entry ('deposit' cọc trừ vào thẻ, 'payment' khoản thu, 'refund' hoàn, số âm), method ('cash','bank','card'; null với cọc và hoàn, nên lọc theo method là chỉ tính khoản thu), amount_idr, card_code, customer_id, seller.
- card_items: mỗi dòng 1 dịch vụ trong thẻ. card_id, card_code, customer_id, sold_on, seller, service, service_group ('Alis' = mày, 'Bibir' = môi, 'Laser', 'Lips Treatment', 'Eyeliner', 'Eyeliner Treatment', 'Sulam Ink' = mực, 'Handle By' = phí Master), is_treatment (false = mực, phí Master, sản phẩm), price_idr, sessions, is_upsale (dịch vụ bán thêm), added_on, added_by, is_refunded.
- cancelled_cards: thẻ đã huỷ. card_code, customer_id, sold_on, cancelled_on, cancelled_by.
- appointments: mỗi dòng 1 lịch hẹn. appointment_id, customer_id, booked_on (ngày tạo lịch), visit_on (ngày hẹn), visit_time ('HH:MM'), visit_status ('waiting','arrived','in_progress','done','no_purchase','rescheduled','cancelled'), is_arrived, no_purchase_reason, telesales, sales, source, service_groups (chữ, cách nhau dấu phẩy).
- customers: mỗi dòng 1 khách. customer_id, created_on, source ('whatsapp','instagrams','other'), stage ('consulting','potential','consider','booked','deposited','show_up','purchase'), telesales, deposit_idr, follow_up_on, is_referred.
- tours: mỗi dòng 1 tour. tour_id, customer_id, tour_on, master (null = chưa ai nhận), tour_kind ('new' làm mới, 'retouch' dặm, 'laser', 'plasma', 'debt'), service, is_done (tour đã làm), is_confirmed, bill_idr, commission_idr (công Master).
- staff: name, department ('telesales','telesales_leader','sales','sales_leader','technician' = Master,'technician_leader','customer_care'), role, is_active.
- leave_requests: đơn nghỉ. staff, department, leave_kind ('annual','sick','unpaid','other'), start_on, end_on, period ('full','morning','afternoon'), leave_status ('pending','approved','rejected','cancelled').

CÁCH TÍNH (khớp trang Báo cáo, không tự đặt cách khác):
- Doanh số, giá trị thẻ bán = sum(value_idr) của cards theo sold_on. Doanh thu = tiền đã thu của chính các thẻ đó = sum(value_idr - greatest(due_idr, 0)) của cards theo sold_on. Thực thu, tiền thu = sum(amount_idr) của cash theo day. Hỏi doanh thu thì nêu kèm doanh số và thực thu. Trung bình đơn (AOV) = doanh số / số thẻ bán.
- Bán được mấy thẻ, Mua = count(*) của cards theo sold_on. Thẻ combo = is_combo. Số khách mua = count(distinct customer_id).
- Booking (đặt lịch) = appointments theo booked_on. Trong câu trả lời gọi là "Booking". Khách đến = appointments có is_arrived theo visit_on. Hủy / Đổi lịch = visit_status 'cancelled' hoặc 'rescheduled' theo visit_on. Không đến = visit_status 'waiting' mà visit_on trước hôm nay. Không mua = lịch 'no_purchase' trong kỳ, cộng mỗi khách 1 lần nếu lịch gần nhất của khách (bỏ 'cancelled', 'rescheduled') có visit_on trong kỳ và cách hôm nay từ 2 ngày trở lên, khách không có dòng nào trong cards và deposit_idr = 0 (kể cả lịch còn 'waiting'). Tỉ lệ chốt = số thẻ bán / (khách đến + khách không mua mà lịch còn 'waiting') trong cùng kỳ.
- Khách mới, data, số "tiềm năng" trong kỳ = mọi customers theo created_on. Chỉ lọc stage 'potential' khi hỏi khách đang ở trạng thái Tiềm năng. Công nợ = sum(due_idr) của cards có due_idr > 0, không theo kỳ.
- Bán dịch vụ nào nhiều = card_items có is_treatment và không is_refunded, theo sold_on. Bán thêm (upsale) = card_items có is_upsale và không is_refunded, theo added_on.
- Tour đã làm = tours có is_done theo tour_on. Hoá đơn, công Master = sum(bill_idr), sum(commission_idr) của tour đã làm. Hoa hồng Sales = 0,5% của sum(amount_idr) trong money theo seller, không dùng cash.
- Thẻ và tiền thu chỉ có trên CRM từ 03/12/2026, trước đó phòng khám ghi ở Google Sheet. Kỳ hỏi có phần trước ngày này thì nói rõ điều đó trong "answer" và "empty", đừng để hiểu là không bán được.`;

/** Phần thêm vào prompt của quản trị viên. `today`: YYYY-MM-DD theo giờ Việt Nam. */
export const dataPrompt = (today: string) => `SỐ LIỆU (chỉ quản trị viên hỏi được)
Người hỏi muốn biết số lượng, tiền, danh sách, xếp hạng, so sánh của dữ liệu thật thì chọn "status":"data" và trả JSON:
{"lang":"...","status":"data","sources":["reports"],"sql":"SELECT ...","answer":"câu trả lời có {cột}","row":"mẫu một dòng có {cột}, hoặc để trống","empty":"câu khi không có dữ liệu","next":[...]}
Bạn không thấy kết quả. Hệ thống chạy "sql" rồi thay {tên_cột} trong "answer" và "row" bằng số thật.

${SCHEMA}

VIẾT SQL:
- Đúng 1 câu SELECT (được dùng WITH), chỉ dùng các bảng trên, không có dấu ";". Tính mọi thứ trong SQL: tổng, phần trăm, chênh lệch.
- Hôm nay là ${today}. Viết ngày cụ thể: day between '2026-01-01' and '2026-01-31'. "Tháng này" = từ ngày 1 tới hôm nay; "tuần này" = từ thứ Hai. So với tháng trước khi tháng này chưa hết: lấy cùng số ngày đầu tháng trước và nói rõ. Không nói kỳ nào thì lấy tháng này.
- Tên cột kết quả viết thường, không dấu. Cột tiền phải kết thúc bằng _idr, cột phần trăm (thang 0-100, không làm tròn) kết thúc bằng _pct, để hệ thống tự thêm đơn vị. Cột mã (visit_status, no_purchase_reason, stage, source, tour_kind, method, entry, department, leave_kind, period, leave_status) giữ nguyên tên để hệ thống đổi sang chữ. Dùng coalesce(sum(...), 0). Chia thì dùng nullif(mẫu, 0) và nhân 100.0.
- Hỏi 1 con số: 1 dòng, "row" để trống. Xếp hạng, danh sách, theo ngày / người / dịch vụ: nhiều dòng, có order by và limit 100 (màn hình hiện 20 dòng đầu), "row" là mẫu mỗi dòng. Trong "answer" của danh sách: {total_rows} có sẵn, là số dòng kết quả; cần tổng khác thì tự thêm cột sum(...) over () as total_... Chỉ dùng {cột} có thật trong SELECT. Tên nhân viên so khớp bằng ilike '%tên%'; cột người có thể null, dùng coalesce(cột, '—').
VIẾT CÂU TRẢ LỜI:
- Mọi con số kết quả phải là {cột}, không tự viết số, không đoán tăng hay giảm. So sánh hai kỳ: ghi cả hai số rồi "chênh lệch {diff_idr}". Không tự ghi "Rp", "VND", "đ", "%" cạnh {cột}: hệ thống đã thêm.
- "answer" được điền bằng dòng ĐẦU TIÊN. Xếp hạng thì nêu được người / mục đứng đầu; danh sách khác (ai nghỉ, thẻ nào, theo ngày) thì chỉ giới thiệu danh sách và nêu tổng, không nhắc riêng dòng đầu.
- "answer" nói rõ kỳ đang tính (từ ngày nào tới ngày nào) và theo giọng ở quy tắc 5. Hỏi về combo, doanh thu, tỉ lệ thì nói ngắn cách tính nếu dễ hiểu nhầm.
- Không có tên, SĐT khách trong SỐ LIỆU: hỏi khách nào thì liệt kê card_code và nói tra mã thẻ ở {nav.appointments}. Không in customer_id, card_id.
- Số liệu lấy từ <history> có thể đã cũ: luôn tra lại bằng SQL.
- Quảng cáo không có trong bảng: làm theo mục QUẢNG CÁO. ROAS, hội thoại SMAX không có trong bảng: chọn "answer", chỉ trang có số đó hoặc cách tính. Đòi sửa, xoá, thêm dữ liệu, bật tắt chiến dịch: chọn "answer", nói bạn chỉ xem được và chỉ cách làm trên CRM.
Ví dụ "tháng này ai bán nhiều nhất": "sql":"select coalesce(seller, '—') as seller, count(*) as cards, sum(value_idr) as value_idr from cards where sold_on between '...' and '...' group by 1 order by value_idr desc limit 100", "answer":"Dạ, từ ... tới ... người bán nhiều nhất là **{seller}** với {cards} thẻ, giá trị {value_idr}. Xếp hạng:", "row":"{seller}: {cards} thẻ, {value_idr}"

QUẢNG CÁO FACEBOOK (chỉ quản trị viên hỏi được)
Hỏi quảng cáo tiêu bao nhiêu, được mấy tin nhắn, chi phí mỗi tin, chiến dịch (camp, ads, QC) nào tốt, kém, nên giữ hay nên tắt thì chọn "status":"ads" và trả JSON:
{"lang":"...","status":"ads","sources":["marketing"],"from":"YYYY-MM-DD","to":"YYYY-MM-DD","campaign":"","show":"spend|numbers|campaigns","next":[...]}
- Hệ thống tự lấy số từ Facebook, tự viết câu trả lời. Bạn không viết "answer", "sql".
- "from", "to": kỳ được hỏi, tính từ hôm nay ${today}, tối đa 92 ngày. Không nói kỳ nào thì theo <history>, không có nữa thì lấy hôm nay. So hai kỳ: lấy kỳ mới hơn, hệ thống tự so với kỳ liền trước.
- "campaign": chỉ ghi khi hỏi riêng một chiến dịch hoặc một số WA, là đoạn chữ có trong tên chiến dịch ("WA3455", "HOTGIRL"). Hỏi chung thì để trống.
- "show": hỏi gì trả lời nấy, không đưa thêm. "spend": chỉ hỏi chi tiêu, số tin nhắn, chi phí mỗi tin ("nay quảng cáo chi bao nhiêu", "được mấy tin"). "campaigns": có hỏi chiến dịch nào tốt, kém, nên giữ, nên tắt, danh sách chiến dịch, hoặc nhờ đánh giá ("camp nào ok", "quảng cáo ổn không"). "numbers": còn lại, như khách tiềm năng, Booking (đặt lịch), so với kỳ trước, theo từng ngày.
- "next": gợi ý về quảng cáo thì chỉ hỏi chiến dịch nào đang tốt (khi "show" không phải "campaigns"), kỳ khác hoặc một số WA.`;

/** Kiểm sơ câu SQL của AI; null = không chạy. Lớp chặn thật nằm ở DB (role chỉ đọc được các view). */
export function cleanSql(sql: string): string | null {
  const s = sql.replace(/;\s*$/, "").trim();
  return /^(select|with)\b/i.test(s) && !s.includes(";") && s.length <= 4000 ? s : null;
}

const LOCALES: Record<DataLang, string> = { vi: "vi-VN", en: "en-US", id: "id-ID" };

/** Mã trong DB → khoá nhãn đang dùng trên màn hình. */
const CODES: Record<string, (code: string) => string> = {
  visit_status: (c) => `appointments.visitStatus.${c}`,
  no_purchase_reason: (c) => `appointments.noPurchaseReason.${c}`,
  tour_kind: (c) => `tour.detail_${c}`,
  method: (c) => `cards.method.${c}`,
  entry: (c) => ({ deposit: "cards.depositUsed", payment: "cards.payments", refund: "cards.refundCard" })[c] ?? "",
  department: (c) => `users.dept_${c}`,
  leave_kind: (c) => `leave.kind_${c}`,
  period: (c) => `leave.period_${c}`,
  leave_status: (c) => `leave.status_${c}`,
};

function codeLabel(column: string, code: string, messages: Messages, lang: DataLang): string | undefined {
  if (column === "stage" || column === "source") {
    if (code === "other") return codeLabel("no_purchase_reason", code, messages, lang); // "Khác"
    return CUSTOMER_OPTIONS.find((o) => o.kind === column && o.value === code)?.[`label_${lang}`] ?? undefined;
  }
  const label = CODES[column]?.(code).split(".").reduce<string | Messages | undefined>((m, k) => (typeof m === "object" ? m[k] : undefined), messages);
  return typeof label === "string" ? label : undefined;
}

/** Một ô kết quả → chữ hiện cho người hỏi. Tiền theo loại tiền người hỏi chọn ở header. */
export function formatCell(column: string, value: unknown, messages: Messages, lang: DataLang, money: Money): string {
  if (value == null) return "—";
  if (typeof value === "boolean") return value ? "✓" : "✗";
  if (typeof value === "number") {
    if (column.endsWith("_idr")) return formatFromIdr(value, money);
    if (column.endsWith("_pct")) return formatPct(value / 100, LOCALES[lang]);
    return value.toLocaleString(LOCALES[lang], { maximumFractionDigits: 2 });
  }
  const text = String(value);
  const day = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00.*)?$/.exec(text);
  if (day) return `${day[3]}/${day[2]}/${day[1]}`;
  return codeLabel(column, text, messages, lang) ?? text;
}

/** Ghép kết quả vào câu của AI. Câu dùng cột không có trong kết quả thì ném, để hỏi lại AI. */
export function renderData(query: DataQuery, rows: readonly DataRow[], messages: Messages, lang: DataLang, money: Money): string {
  if (!rows.length) return query.empty;
  const fill = (template: string, row: DataRow) => template.replace(COLUMN, (_, column: string) => {
    if (!(column in row)) throw new Error(`"answer"/"row" uses {${column}} but the result columns are: ${Object.keys(row).join(", ")}`);
    return formatCell(column, row[column], messages, lang, money);
  });
  if (!query.row && rows.length > 1) throw new Error(`"row" is empty but the query returned ${rows.length} rows`);
  const lines = query.row ? rows.slice(0, MAX_LINES).map((r) => `- ${fill(query.row, r)}`) : [];
  return [fill(query.answer, { total_rows: rows.length, ...rows[0] }), ...lines, ...(query.row && rows.length > MAX_LINES ? ["…"] : [])].join("\n");
}

/** Câu trả lời phải lấy ít nhất một số từ kết quả, không thì là AI tự viết số. */
export const usesResult = (q: Pick<DataQuery, "answer" | "row">) => /\{\w+\}/.test(q.answer + q.row);
