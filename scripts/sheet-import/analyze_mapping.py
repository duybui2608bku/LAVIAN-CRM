"""Đo độ chính xác ánh xạ sheet → CRM (KHÔNG ghi DB). In tóm tắt + xuất out/review/*.csv để duyệt.

python -I scripts/sheet-import/analyze_mapping.py
"""
import collections, csv, datetime as dt, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import normalize as N, mapping as M

sys.stdout.reconfigure(encoding='utf-8')
REV = os.path.join(HERE, 'out', 'review'); os.makedirs(REV, exist_ok=True)
crm = json.load(open(os.path.join(HERE, 'data', 'crm.json'), encoding='utf-8'))
recs = N.load()
pct = lambda a, b: f'{a}/{b} ({100 * a / b:.1f}%)' if b else '0/0'

def write(name, header, rows):
    with open(os.path.join(REV, name), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f); w.writerow(header); w.writerows(rows)

def H(t): print(f'\n══════ {t} ══════')

# ───── 1. Tab & dòng ─────
H('1. ĐỌC TAB')
by_tab = collections.defaultdict(list)
for r in recs: by_tab[r['tab']].append(r)
print(f"{'tab':24} {'dòng':>5} {'SĐT':>12} {'ngày':>12} {'giờ':>12}")
for t, rs in by_tab.items():
    n = len(rs)
    print(f"{t[:24]:24} {n:5} {sum(1 for r in rs if r['phone_key']):6}/{n:<5} {sum(1 for r in rs if r['date']):6}/{n:<5} "
          f"{sum(1 for r in rs if r['time']):5}/{sum(1 for r in rs if r['time_raw']):<5}")
date_how = collections.Counter(r['date_how'] for r in recs)
print('Cách lấy ngày:', dict(date_how))

# ───── 2. SĐT ─────
H('2. SỐ ĐIỆN THOẠI')
n = len(recs); ok = [r for r in recs if r['phone_key']]
print('Dòng có SĐT hợp lệ:', pct(len(ok), n))
bad = [r for r in recs if not r['phone_key']]
kinds = collections.Counter('trống' if not r['phone_raw'] else 'IG/chữ' if re.search(r'[a-zA-Z@]', r['phone_raw']) else 'số sai độ dài/đầu số' for r in bad)
print('Không hợp lệ:', dict(kinds))
write('phone_invalid.csv', ['tab', 'row', 'name', 'phone_raw'], [(r['tab'], r['row'], r['name'], r['phone_raw']) for r in bad])
multi = [r for r in ok if r['phone_rest'] and re.search(r'\d{6}', r['phone_rest'])]
print('Ô có 2 số (lấy số đầu, số sau vào ghi chú):', len(multi))
lens = collections.Counter(len(r['phone_key']) + 1 for r in ok)
print('Độ dài số (có 0 đầu):', dict(sorted(lens.items())))
keys = {r['phone_key'] for r in ok}
print('SĐT khác nhau:', len(keys))

# ───── 3. Tên theo SĐT ─────
H('3. TÊN — 1 SĐT NHIỀU TÊN')
def norm_name(s): return re.sub(r'[^a-z ]', '', re.sub(r'\(.*?\)', '', (s or '').lower().replace('~', ''))).split()
names = collections.defaultdict(collections.Counter)
for r in ok:
    if r['name']: names[r['phone_key']][r['name']] += 1
def same_person(a, b):
    ta, tb = set(norm_name(a)), set(norm_name(b))
    return bool(ta & tb) or any(x.startswith(y) or y.startswith(x) for x in ta for y in tb if len(x) > 2 and len(y) > 2)
conflict = []
for k, c in names.items():
    ns = list(c)
    if len(ns) > 1 and not all(same_person(ns[0], x) for x in ns[1:]): conflict.append((k, ns))
print('SĐT có ≥2 tên khác hẳn nhau (có thể là người nhà dùng chung số / nhập nhầm):', pct(len(conflict), len(names)))
write('phone_multi_names.csv', ['phone', 'names'], [(N.format_phone(k), ' | '.join(v)) for k, v in conflict])

# ───── 4. Khách CRM trùng ─────
H('4. ĐỐI CHIẾU KHÁCH CRM')
crm_by_key = {}
for c in crm['customers']:
    if c['deleted_at']: continue
    k, _ = N.phone_key(c['phone'])
    if k: crm_by_key[k] = c
both = keys & set(crm_by_key)
print('SĐT sheet đã có trên CRM:', len(both), '| khách mới sẽ tạo:', len(keys - set(crm_by_key)))
mism = []
for k in both:
    crm_name = crm_by_key[k]['full_name']
    sheet_names = list(names.get(k, {}))
    if sheet_names and not any(same_person(crm_name, s) for s in sheet_names):
        mism.append((N.format_phone(k), crm_name, ' | '.join(sheet_names)))
print('Trong đó tên CRM ≠ mọi tên trên sheet:', pct(len(mism), len(both)))
write('crm_name_mismatch.csv', ['phone', 'crm_name', 'sheet_names'], mism)

# ───── 5. Ngày: so với ngày thanh toán trong KETERANGAN ─────
H('5. NGÀY DÒNG vs NGÀY "Paid (d/m)" TRONG Ô TIỀN')
cmp = collections.Counter(); bad_dates = []
for r in recs:
    if not r['date']: continue
    for b in N.parse_ket(r['ket']):
        ds = [d for _, d in b['paid'] if d]
        if not ds: continue
        pd, _ = N.parse_date(ds[-1], r['date'].year, r['date'].month)
        if not pd: cmp['paid date unreadable'] += 1; continue
        diff = abs((pd - r['date']).days)
        cmp['khớp ngày' if diff == 0 else '±1–3 ngày' if diff <= 3 else '4–31 ngày' if diff <= 31 else '> 31 ngày'] += 1
        if diff > 3: bad_dates.append((r['tab'], r['row'], r['name'], r['date'], ds[-1], pd, diff))
print(dict(cmp))
write('date_vs_paid.csv', ['tab', 'row', 'name', 'row_date', 'paid_raw', 'paid_date', 'diff_days'], bad_dates)
nodate = [r for r in recs if not r['date']]
print('Dòng không xác định được ngày:', pct(len(nodate), n))
write('date_missing.csv', ['tab', 'row', 'name', 'how'], [(r['tab'], r['row'], r['name'], r['date_how']) for r in nodate])

# ───── 6. Trạng thái Konfirmasi ─────
H('6. TRẠNG THÁI (Konfirmasi / XÁC NHẬN)')
cc = collections.Counter(r['confirm_raw'].lower() for r in recs if r['group'] == 'appt')
rows6, unm = [], 0
for v, c in cc.most_common():
    m, rx = M.map_confirm(v)
    if m is None: unm += c
    rows6.append((v, c, m[0] if m else '?', m[1] if m else '?'))
print('Giá trị khác nhau:', len(cc), '| dòng chưa ánh xạ:', pct(unm, sum(cc.values())))
for x in rows6[:25]: print('   ', x)
write('confirm_values.csv', ['value', 'rows', 'visit_status', 'booking_confirm'], rows6)

# ───── 7. Nguồn ─────
H('7. NGUỒN')
sc = collections.Counter(r['source_raw'] for r in recs)
print([(v, c, M.map_source(v)) for v, c in sc.most_common(12)])

# ───── 8. Nhân viên ─────
H('8. NHÂN VIÊN')
prof = {p['user_name'].lower(): p for p in crm['profiles']}
def staff_match(s):
    k = M.staff_key(s)
    if not k: return ''
    name = M.STAFF_ALIASES.get(k) or (prof[k]['user_name'] if k in prof else None)
    return f"{name} ({prof[name.lower()]['department']})" if name and name.lower() in prof else '—'
for col in ('tele_raw', 'sales_raw'):
    c = collections.Counter(M.staff_key(r[col]) for r in recs if r[col])
    tot = sum(c.values()); matched = sum(v for k, v in c.items() if staff_match(k) not in ('', '—'))
    print(f'Cột {col}: {len(c)} giá trị, khớp tài khoản CRM {pct(matched, tot)}')
    print('    ', [(k, v, staff_match(k)) for k, v in c.most_common(18)])
    write(f'staff_{col}.csv', ['value', 'rows', 'crm_user'], [(k, v, staff_match(k)) for k, v in c.most_common()])

# ───── 9. Danh mục dịch vụ (cột Service) ─────
H('9. CỘT SERVICE → DANH MỤC')
cs = collections.Counter(r['service_raw'] for r in recs if r['service_raw'])
unm = [(v, c) for v, c in cs.items() if not M.map_categories(v)]
print('Giá trị khác nhau:', len(cs), '| dòng không ra danh mục:', pct(sum(c for _, c in unm), sum(cs.values())))
print('    chưa ánh xạ:', sorted(unm, key=lambda x: -x[1])[:15])
write('service_column.csv', ['value', 'rows', 'categories'], [(v, c, ','.join(M.map_categories(v))) for v, c in cs.most_common()])

# ───── 10. Ô KETERANGAN ─────
H('10. Ô TIỀN (KETERANGAN)')
with_ket = [r for r in recs if r['ket'].strip()]
structured = [r for r in with_ket if re.search(r'(?i)service\s*:', r['ket'])]
print('Dòng có ô KETERANGAN:', len(with_ket), '| có cấu trúc "Service :":', len(structured))
loose = collections.Counter(re.sub(r'\d+', '#', r['ket'].lower().strip())[:30] for r in with_ket if r not in structured)
print('    Ô không cấu trúc (mẫu hay gặp):', loose.most_common(12))
write('ket_unstructured.csv', ['tab', 'row', 'name', 'phone', 'ket'],
      [(r['tab'], r['row'], r['name'], r['phone_raw'], r['ket']) for r in with_ket if r not in structured])

blocks = []
for r in structured:
    for b in N.parse_ket(r['ket']): blocks.append((r, b))
print('Khối giao dịch:', len(blocks))
st = collections.Counter(); money_rows = []
svc_tok = collections.Counter(); tok_map = {}
alloc = collections.Counter()
for r, b in blocks:
    p, paid = b['price'], sum(a for a, _ in b['paid'])
    if p is None:
        cls = 'không có Price'
    elif not b['paid'] and not b['dp']:
        cls = 'có Price nhưng chưa ghi thu đồng nào'
    else:
        due = p - b['voucher'] - b['dp'] - paid
        if due == 0: cls = 'đủ tiền (công nợ 0)'
        elif due > 0: cls = 'còn nợ, có ghi Sisa khớp' if b['sisa'] == due else 'còn nợ, Sisa không ghi/không khớp'
        else: cls = 'thu vượt giá'
        money_rows.append((r['tab'], r['row'], r['name'], p, b['voucher'], b['dp'], paid, b['sisa'], due, cls, r['ket'][:300]))
    st[cls] += 1
    toks = M.split_services(b['service'])
    if not toks: alloc['không đọc được tên DV'] += 1
    for t, free in toks:
        name, _ = M.map_service(t)
        svc_tok[t.lower()] += 1; tok_map[t.lower()] = name
    priced = [t for t, f in toks if not f]
    if len(priced) <= 1: alloc['1 DV có giá → nhận cả giá'] += 1
    elif b['subprices'] and len(b['subprices']) >= len(priced): alloc['nhiều DV, có giá con'] += 1
    else: alloc['nhiều DV, KHÔNG có giá con → dồn giá cho DV đầu'] += 1
print('Phân loại tiền:', dict(st))
fl = collections.Counter(f.split(':')[0] for _, b in blocks for f in b['flags'])
print('Cờ số liệu:', dict(fl), [f for _, b in blocks for f in b['flags']][:10])
print('Phân bổ giá:', dict(alloc))
write('ket_money.csv', ['tab', 'row', 'name', 'price', 'voucher', 'dp', 'paid', 'sisa', 'due_calc', 'class', 'ket'],
      [m for m in money_rows if m[9] != 'đủ tiền (công nợ 0)'])
tot = sum(svc_tok.values())
mapped = sum(c for t, c in svc_tok.items() if tok_map[t] not in ('?', None))
known_none = sum(c for t, c in svc_tok.items() if tok_map[t] is None)
print(f'Tên DV (token): {len(svc_tok)} khác nhau, {tot} lượt | ánh xạ được {pct(mapped, tot)} | nhận ra nhưng CRM chưa có DV {known_none} | không nhận ra {tot - mapped - known_none}')
write('ket_services.csv', ['token', 'count', 'crm_service'], [(t, c, tok_map[t]) for t, c in svc_tok.most_common()])
print('    không nhận ra (top):', [(t, c) for t, c in svc_tok.most_common() if tok_map[t] == '?'][:20])
print('    CRM chưa có (top):', [(t, c) for t, c in svc_tok.most_common() if tok_map[t] is None][:12])
meth = collections.Counter(b['method'] or 'không ghi (→ cash)' for _, b in blocks)
print('Phương thức:', dict(meth))

# ───── 11. Trùng giao dịch giữa các tab ─────
H('11. GIAO DỊCH CHÉP Ở NHIỀU TAB')
def first_paid(r, b):
    for _, d in b['paid']:
        pd, _ = N.parse_date(d, r['date'].year if r['date'] else None, r['date'].month if r['date'] else None)
        if pd: return pd
    return r['date']
groups = collections.defaultdict(list)
for r, b in blocks:
    if b['price'] is None or not r['phone_key']: continue
    groups[(r['phone_key'], b['price'])].append((first_paid(r, b), r['tab'], r['row']))
dup_groups = 0; dup_extra = 0; tabsets = collections.Counter(); same_tab_dup = 0
for k, items in groups.items():
    items.sort(key=lambda x: (x[0] or dt.date.min))
    clusters = []
    for it in items:
        if clusters and it[0] and clusters[-1][-1][0] and abs((it[0] - clusters[-1][-1][0]).days) <= 3: clusters[-1].append(it)
        else: clusters.append([it])
    for cl in clusters:
        if len(cl) > 1:
            dup_groups += 1; dup_extra += len(cl) - 1
            tabsets[tuple(sorted({x[1] for x in cl}))] += 1
            if len({x[1] for x in cl}) < len(cl): same_tab_dup += 1
uniq = len(blocks) - dup_extra
print(f'Khối có Price: {sum(1 for _, b in blocks if b["price"] is not None)} → sau gộp trùng: ~{uniq - st["không có Price"]} giao dịch')
print('Nhóm trùng:', dup_groups, '| trong đó trùng ngay trong 1 tab:', same_tab_dup)
for k, v in tabsets.most_common(10): print('    ', v, k)

# ───── 12. Giao dịch sheet vs thẻ CRM ─────
H('12. SHEET vs THẺ CRM (cùng khách)')
crm_cust = {c['id']: c for c in crm['customers']}
crm_cards = collections.defaultdict(list)
for c in crm['cards']:
    if c['cancelled_at']: continue
    k, _ = N.phone_key(crm_cust.get(c['customer_id'], {}).get('phone', ''))
    if k: crm_cards[k].append(c)
hits = []
for r, b in blocks:
    if r['phone_key'] in crm_cards and b['price'] is not None:
        for c in crm_cards[r['phone_key']]:
            cd = dt.date.fromisoformat(c['created_at'][:10]); fp = first_paid(r, b)
            if fp and abs((cd - fp).days) <= 7:
                hits.append((r['tab'], r['row'], r['name'], fp, b['price'], c['code'], cd, sum(i['price'] for i in c['items'])))
print('Thẻ CRM hiện có:', len(crm['cards']), '| khối sheet trùng khách & ±7 ngày với thẻ CRM:', len(hits))
for h in hits[:12]: print('    ', h)
write('crm_card_overlap.csv', ['tab', 'row', 'name', 'sheet_date', 'sheet_price', 'crm_code', 'crm_date', 'crm_items_total'], hits)

# ───── 13. Buổi làm ─────
H('13. CỘT BUỔI LÀM')
sv = collections.Counter(s.lower() for r in recs for s in r['sessions'])
print('Khách có dữ liệu buổi làm:', len({r['phone_key'] for r in recs if r['sessions']}), '| giá trị:', sv.most_common(20))

# ───── 14. Doanh thu theo tháng (sau gộp thô) ─────
H('14. DOANH THU THEO THÁNG (Paid + Dp, theo ngày thanh toán đầu, chưa gộp trùng)')
mon = collections.Counter()
for r, b in blocks:
    fp = first_paid(r, b)
    if fp: mon[fp.strftime('%Y-%m')] += sum(a for a, _ in b['paid']) + b['dp']
for k in sorted(mon): print('   ', k, f'{mon[k]:,}')
