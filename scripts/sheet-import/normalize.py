"""Đọc các tab sheet (CSV đã tách) → dòng chuẩn hoá + cờ bất thường. KHÔNG ghi DB.

python -I scripts/sheet-import/normalize.py  →  out/rows.csv, out/blocks.csv
"""
import csv, datetime as dt, glob, json, os, re, sys

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
CSV_DIR, OUT = os.path.join(HERE, 'data', 'csv'), os.path.join(HERE, 'out')

# ───────────── Cấu hình từng tab: năm-tháng + vị trí cột (0-based) ─────────────
# ket = ô KETERANGAN (tiền), sales = cột "Booking hari" (Sales ở cơ sở / ghi chú), tele = cột Sale (Telesales)
A = dict(ket=0, metode=1, sales=2, confirm=3, name=4, phone=5, time=6, service=7, tele=8, source=9, notes=[10, 11, 12])
A426 = dict(ket=0, metode=2, sales=3, confirm=4, name=6, phone=7, time=8, service=9, tele=10, source=11, notes=[12, 13])
B = dict(ket=0, booked_on=1, confirm=2, name=3, phone=4, time=5, service=6, tele=7, source=8, notes=[9, 10])
B1025 = dict(ket=0, booked_on=1, confirm=2, name=3, phone=4, time=5, service=6, tele=7, notes=[8])
C = dict(ket=1, date=2, confirm=3, name=4, phone=5, service=6, tele=7, sessions=[8, 9, 10, 11, 12], notes=[13, 14])
C2 = dict(ket=1, date=2, name=3, phone=4, service=5, tele=6, notes=[7, 12, 13])
VN1 = dict(booked_on=1, name=2, phone=3, time=4, service=5, booked=6, tele=7, confirm=8)
VN9 = dict(booked_on=1, name=2, phone=3, service=4, booked=5, time=6, date=7, tele=8, notes=[9], confirm=10)
HL9 = dict(booked_on=1, name=2, phone=3, service=4, booked=5, time=6, date=7, tele=8, notes=[9], confirm=10)

TABS = {  # tên tab: (nhóm, năm, tháng, layout, cách lấy ngày)
    'JANJI TEMU 1226': ('appt', 2026, 12, A, 'header'), 'JANJI TEMU 1126': ('appt', 2026, 11, A, 'header'),
    'JANJI TEMU 1026': ('appt', 2026, 10, A, 'header'), 'JANJI TEMU 926': ('appt', 2026, 9, A, 'header'),
    'JANJI TEMU 826': ('appt', 2026, 8, A, 'header'), 'JANJI TEMU 726': ('appt', 2026, 7, A, 'header'),
    'JANJI TEMU 626': ('appt', 2026, 6, A, 'header'), 'JANJI TAMU 526': ('appt', 2026, 5, A, 'header'),
    'JANJI TAMU 426': ('appt', 2026, 4, A426, 'header'), 'JANJI TAMU 326': ('appt', 2026, 3, A, 'header'),
    'JANJI TAMU 226': ('appt', 2026, 2, A, 'header'), 'JANJI TAMU 126': ('appt', 2026, 1, A, 'header'),
    'JANJI TEMU 127': ('appt', 2027, 1, A, 'header'), 'JANJI TEMU 227': ('appt', 2027, 2, A, 'header'),
    'Janji tamu 1225': ('appt', 2025, 12, B, 'header'), 'Janji tamu 1125': ('appt', 2025, 11, B, 'header'),
    'Janji Temu T102025': ('appt', 2025, 10, B1025, 'header'), 'Janji Temu T92025': ('appt', 2025, 9, B1025, 'header'),
    'Janji T12025': ('appt', 2025, 1, VN1, 'header'), 'LỊCH HẸN T9APPOINTMENTS': ('appt', 2024, 9, VN9, 'col'),
    'Data HELEN T9': ('appt', 2024, 9, HL9, 'col'),
    'CS DATA': ('cs', None, None, C, 'col'), 'CS DATA LAMA': ('cs', None, None, C, 'col'),
    'CUST ARA': ('cs', None, None, C, 'col'), 'CS DATA 2': ('cs', 2026, None, C2, 'col'),
}
SKIP_NOTE = {'Bản sao của JANJI TEMU 926': 'bản sao của JANJI TEMU 926'}

# ───────────── Chuẩn hoá giá trị ─────────────
def clean(s): return re.sub(r'\s+', ' ', (s or '').replace(' ', ' ')).strip()

def phone_key(raw):
    """→ (khoá số bỏ 0/62, phần còn lại của ô). Khoá None nếu không có số di động hợp lệ."""
    s = (raw or '').strip()
    if re.fullmatch(r'\d\.\d+E\d+', s): s = str(int(round(float(s))))
    for part in re.split(r'[/\n,;]| or | atau ', s):
        d = re.sub(r'\D', '', part)
        d = re.sub(r'^(62|0)', '', d)
        if d.startswith('8') and 9 <= len(d) <= 13:
            rest = clean(s.replace(part, '', 1)) if part != s else ''
            return d, rest
    return None, clean(s)

def format_phone(key):  # khớp lib/phone.ts#formatPhone (0 + nhóm 4-4-còn lại)
    d = '0' + key
    n = len(d)
    mid = min(4, -(-(n - 4) // 2))
    return f'{d[:4]}-{d[4:4 + mid]}-{d[4 + mid:]}'

EXCEL0 = dt.date(1899, 12, 30)
def parse_date(raw, year=None, month=None):
    """serial Excel / d/m / d/m/yyyy → (date, cách đọc). Năm thiếu → lấy năm tab, lệch tháng tab > 6 → năm ±1."""
    s = clean(raw)
    if not s: return None, ''
    try:
        f = float(s)
        if 40000 < f < 50000:
            d = EXCEL0 + dt.timedelta(days=int(f))
            return d, 'serial'
    except ValueError: pass
    m = re.fullmatch(r'(\d{1,2})\s*/\s*(\d{1,2})(?:\s*/\s*(\d{2,4}))?', s)
    if m:
        dd, mm, yy = int(m[1]), int(m[2]), m[3]
        if not (1 <= dd <= 31 and 1 <= mm <= 12): return None, 'bad'
        if yy: y = int(yy) + (2000 if len(yy) == 2 else 0)
        elif year:
            y = year
            if month and mm - month > 6: y -= 1
            if month and month - mm > 6: y += 1
        else: return None, 'no-year'
        try: return dt.date(y, mm, dd), 'dm'
        except ValueError: return None, 'bad'
    return None, 'text'

def parse_time(raw):
    s = clean(raw).lower().replace('.', ':')
    if not s: return None
    try:
        f = float(s.replace(':', '.'))
        if 0 < f < 1: m = round(f * 1440); return f'{m // 60:02d}:{m % 60:02d}'
    except ValueError: pass
    m = re.match(r'^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?', s)
    if not m: return None
    h, mi, ap = int(m[1]), int(m[2] or 0), m[3]
    if ap == 'pm' and h < 12: h += 12
    if ap == 'am' and h == 12: h = 12  # nhiều ô ghi "12am" ý là trưa
    if not ap and 1 <= h <= 7: h += 12  # "1"–"7" giờ làm việc → chiều
    return f'{h:02d}:{mi:02d}' if 0 <= h < 24 and mi < 60 else None

# ───────────── Đọc tab ─────────────
DATEISH = re.compile(r'4\d{4}(\.0)?|\d{1,2}/\d{1,2}')
DAYNUM = re.compile(r'([1-9]|[12]\d|3[01])\.0')  # tiêu đề chỉ ghi số ngày ("1.0", "2.0" — tab 127)

def is_date_header(r, lay):
    """Dòng tiêu đề ngày: ô tên trống (hoặc chính nó là ngày), không SĐT, có 1 ô là ngày / số ngày."""
    nm = clean(cell(r, lay['name'])).replace(' ', '')
    if (nm and not DATEISH.fullmatch(nm)) or phone_key(cell(r, lay['phone']))[0]:
        return None
    filled = [clean(c).replace(' ', '') for c in r[:12] if clean(c)]
    for s in filled:
        if DATEISH.fullmatch(s): return s
    if len(filled) == 1 and DAYNUM.fullmatch(filled[0]): return 'day:' + filled[0][:-2]
    return None

def cell(r, j): return r[j] if j is not None and j < len(r) else ''

def read_tab(path, tab, conf):
    group, year, month, lay, date_mode = conf
    rows = list(csv.reader(open(path, encoding='utf-8-sig')))
    out, cur, cur_how = [], None, ''
    for i, r in enumerate(rows, 1):
        if i == 1 and any(re.search(r'(?i)nama|họ tên|konfirmasi', c) for c in r): continue
        h = is_date_header(r, lay) if date_mode == 'header' else None
        if h is not None:
            first = cur is None and cur_how == ''
            if h.startswith('day:'):
                d, how = dt.date(year, month, int(h[4:])), 'daynum'
            else:
                d, how = parse_date(h, year, month)
            if d and how == 'serial' and year and (d.year, d.month) != (year, month):
                tab_mid = dt.date(year, month, 15)
                if d.month == month:  # serial sai năm (tab chép mẫu cũ) → giữ ngày/tháng, năm theo tab
                    d, how = d.replace(year=year), 'serial-fixed'
                elif first:  # tiêu đề mẫu cũ ở đầu tab (vd 1226 ghi 01/02) → ngày 1 của tháng tab
                    d, how = dt.date(year, month, 1), 'first-header-fixed'
                elif abs((d - tab_mid).days) > 45:
                    d, how = None, 'serial-bad'
                else:
                    how = 'serial-spill'  # tràn sang tháng kề (lịch đặt trước / cuối tháng)
            cur, cur_how = d, how or 'header-unread'
            continue
        cname, praw = clean(cell(r, lay["name"])), cell(r, lay["phone"])
        if not cname and not clean(praw): continue
        key, prest = phone_key(praw)
        rec = dict(tab=tab, row=i)
        rec.update(group=group, name=cname, phone_raw=clean(praw), phone_key=key or '', phone_rest=prest,
                   service_raw=clean(cell(r, lay.get('service'))), tele_raw=clean(cell(r, lay.get('tele'))),
                   sales_raw=clean(cell(r, lay.get('sales'))), source_raw=clean(cell(r, lay.get('source'))),
                   confirm_raw=clean(cell(r, lay.get('confirm'))), metode_raw=clean(cell(r, lay.get('metode'))),
                   booked_raw=clean(cell(r, lay.get('booked'))), time_raw=clean(cell(r, lay.get('time'))),
                   ket=(cell(r, lay.get('ket')) or '').strip(),
                   notes=' | '.join(clean(cell(r, j)) for j in lay.get('notes', []) if clean(cell(r, j))),
                   sessions=[clean(cell(r, j)) for j in lay.get('sessions', []) if clean(cell(r, j))])
        if date_mode == 'header':
            rec['date'], rec['date_how'] = cur, cur_how
            if 'booked_on' in lay:
                rec['booked_on'], _ = parse_date(cell(r, lay['booked_on']), year, month)
        else:
            # cột ngày trên từng dòng; d/m thiếu năm → năm của dòng có ngày gần nhất phía trên (hoặc năm tab)
            ref_y, ref_m = (cur.year, cur.month) if cur else (year, month)
            d, how = parse_date(cell(r, lay['date']), ref_y, ref_m)
            if not d and 'booked_on' in lay:
                d, how = parse_date(cell(r, lay['booked_on']), ref_y, ref_m); how = 'booked_on:' + how
            if d and how in ('serial', 'dm') and not (2023 <= d.year <= 2027): d, how = None, 'out-of-range'
            if d: cur = d
            rec['date'], rec['date_how'] = d, how
        rec['time'] = parse_time(rec['time_raw'])
        out.append(rec)
    return out

def load():
    recs = []
    for fn in sorted(glob.glob(os.path.join(CSV_DIR, '*.csv'))):
        name = os.path.basename(fn)[3:-4].strip()
        if name in TABS: recs += read_tab(fn, name, TABS[name])
    return recs

# ───────────── KETERANGAN → khối giao dịch ─────────────
# Từ khoá đầu dòng (kể cả lỗi gõ Vouvher/Voucer, "Pelunasan"); "Paid 1 :" / "Paid 2 :" → bỏ số thứ tự
LINE = re.compile(r'(?im)^(service|price|harga|vo[a-z]{2,6}r|dp|paid|pelunasan|sisa|notes?|noted)\b\s*(?:\d\s*(?=:))?:?\s*(.*)$')
NUM = re.compile(r'(?i)(\d{1,3}(?:[.,\s]\d{1,3})+|\d+)\s*(k|rb|ribu|jt|juta)?\b')

def amount(s, flags=None):
    """Số tiền đầu tiên trong chuỗi (bỏ ngày trong ngoặc). '2 500.000' → 2500000; '100k' → 100000; '3,5 jt' → 3500000.
    Nhóm nghìn sai ('10.00.000') → vẫn ghép số nhưng gắn cờ 'bad-number'."""
    s = re.sub(r'\([^)]*\)', ' ', s or '')
    s = re.sub(r'(?i)\bR\s*p\s*\.?', ' ', s)
    s = re.sub(r'(\d[.,])\s+(?=\d{3}\b)', r'\1', s)  # 'Rp. 1. 500.000' → 1.500.000
    m = NUM.search(s)
    if not m: return None
    raw, unit = m[1], (m[2] or '').lower()
    if unit in ('jt', 'juta'):
        return int(round(float(raw.replace(' ', '').replace(',', '.')) * 1_000_000)) if re.fullmatch(r'\d+([.,]\d+)?', raw.replace(' ', '')) else None
    groups = re.split(r'[.,\s]', raw)
    if len(groups) > 1 and any(len(g) != 3 for g in groups[1:]) and flags is not None: flags.append('bad-number:' + raw)
    v = int(''.join(groups))
    return v * 1000 if unit in ('k', 'rb', 'ribu') else v

def rupiah(s, flags=None): return amount(s, flags)

def paren_date(s):
    m = re.search(r'\(\s*(\d{1,2}\s*/\s*\d{1,2}(?:\s*/\s*\d{2,4})?)\s*\)', s)
    return m[1].replace(' ', '') if m else None

def parse_ket(text):
    """→ list khối {service, subprices, price, voucher, dp, dp_date, paid:[(amt,date)], sisa, method, extra}."""
    blocks, cur = [], None
    for raw_line in text.replace('\r', '').split('\n'):
        line = re.sub(r'^[\s\-•⁠​*]+', '', raw_line).strip()
        if not line: continue
        m = LINE.match(line)
        key = m[1].lower() if m else None
        if key and key.startswith('vo'): key = 'voucher'
        if key == 'pelunasan': key = 'paid'
        if key == 'service':
            cur = dict(service=clean(m[2]), subprices=[], price=None, voucher=0, dp=0, dp_date=None, paid=[],
                       sisa=None, method=None, extra=[], flags=[])
            blocks.append(cur); continue
        if cur is None:
            if key not in ('price', 'harga'): continue
            # khối thiếu dòng "Service :" nhưng có "Price :" → vẫn là giao dịch, tên DV lấy từ cột Service
            cur = dict(service='', subprices=[], price=None, voucher=0, dp=0, dp_date=None, paid=[],
                       sisa=None, method=None, extra=[], flags=['no-service-line'])
            blocks.append(cur)
        fl = cur['flags']
        if re.search(r'(?i)transfer|\btf\b|qris|debit|edc|\bcard\b', line): cur['method'] = 'bank' if re.search(r'(?i)transfer|\btf\b|qris', line) else 'card'
        val = m[2] if m else line
        if key in ('price', 'harga'):
            if cur['price'] is not None: fl.append('price-twice')
            cur['price'] = rupiah(val, fl); continue
        if key == 'voucher': cur['voucher'] = rupiah(val, fl) or 0; continue
        if key == 'dp': cur['dp'] += rupiah(val, fl) or 0; cur['dp_date'] = paren_date(line); continue
        if key == 'paid':
            amt = rupiah(val, fl)
            if amt: cur['paid'].append((amt, paren_date(line)))
            else: cur['extra'].append(line)
            continue
        if key == 'sisa': cur['sisa'] = rupiah(val, fl); continue
        sp = re.match(r'^([A-Za-z][^:]{2,40}?)\s*[:\-]\s*(R\s*p\.?\s*)?\d', line)
        if sp and cur['price'] is None:
            cur['subprices'].append((clean(sp[1]), rupiah(line[sp.end(1):], fl))); continue
        cur['extra'].append(line)
    return blocks

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    recs = load()
    keys = ['tab', 'row', 'group', 'date', 'date_how', 'time', 'name', 'phone_key', 'phone_raw', 'phone_rest',
            'service_raw', 'tele_raw', 'sales_raw', 'source_raw', 'confirm_raw', 'metode_raw', 'booked_raw', 'notes']
    with open(os.path.join(OUT, 'rows.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f); w.writerow(keys + ['sessions', 'ket'])
        for r in recs: w.writerow([r.get(k, '') for k in keys] + [' > '.join(r['sessions']), r['ket']])
    with open(os.path.join(OUT, 'blocks.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f); w.writerow(['tab', 'row', 'phone_key', 'date', 'service', 'subprices', 'price', 'voucher', 'dp', 'dp_date', 'paid', 'sisa', 'method', 'extra'])
        for r in recs:
            for b in parse_ket(r['ket']):
                w.writerow([r['tab'], r['row'], r['phone_key'], r['date'], b['service'], json.dumps(b['subprices'], ensure_ascii=False),
                            b['price'], b['voucher'], b['dp'], b['dp_date'], json.dumps(b['paid']), b['sisa'], b['method'], ' / '.join(b['extra'])])
    print('rows', len(recs))
