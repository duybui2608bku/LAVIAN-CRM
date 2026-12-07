"""Dựng dữ liệu import từ sheet → file duyệt + SQL đợt 1. KHÔNG ghi DB.

python -I scripts/sheet-import/crm_snapshot.py   # chụp lại CRM ngay trước khi sinh SQL
python -I scripts/sheet-import/build.py

Ra:
  out/review/money_to_fix.csv     khối tiền không cân → kế toán sửa (đợt 2)
  out/review/services_pending.csv khối có DV CRM chưa có / không nhận ra → chờ nhân viên trả lời (đợt 2)
  out/review/wave1_cards.csv      thẻ đợt 1 để soi mẫu
  out/summary.txt                 số lượng + doanh thu theo tháng đợt 1
  out/sql/NNN_*.sql               mỗi file 1 transaction, chạy tuần tự; out/sql/undo.sql hoàn tác
"""
import collections, csv, datetime as dt, json, os, re, sys, uuid
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import normalize as N, mapping as M

sys.stdout.reconfigure(encoding='utf-8')
OUT = os.path.join(HERE, 'out'); REV = os.path.join(OUT, 'review'); SQL = os.path.join(OUT, 'sql')
for d in (REV, SQL): os.makedirs(d, exist_ok=True)
crm = json.load(open(os.path.join(HERE, 'data', 'crm.json'), encoding='utf-8'))
NS = uuid.UUID('5d6c1f0e-8a8e-4b8e-9f4e-1b2c3d4e5f60')  # uuid5 theo sheet_ref → chạy lại ra cùng id
uid = lambda ref: str(uuid.uuid5(NS, ref))
WIB = '+07'

def write(name, header, rows):
    with open(os.path.join(REV, name), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f); w.writerow(header); w.writerows(rows)

# ───────────── Tên: cùng người? ─────────────
def norm_name(s): return re.sub(r'[^a-z ]', '', re.sub(r'\(.*?\)', '', (s or '').lower().replace('~', ''))).split()
def same_person(a, b):
    ta, tb = set(norm_name(a)), set(norm_name(b))
    if not ta or not tb: return True
    return bool(ta & tb) or any(x.startswith(y) or y.startswith(x) for x in ta for y in tb if len(x) > 2 and len(y) > 2)

# ───────────── Tra cứu CRM ─────────────
SERVICES = {}
for s in crm['services']:
    SERVICES.setdefault(s['name'], s)                   # tên không trùng nhóm
    SERVICES[f"{s['group_id']}:{s['name']}"] = s         # 'laser:Laser Removal (once)'
def service_of(name):
    return SERVICES.get(name) if name and name not in ('?', 'PRODUCT') else None

PROF = {}
for p in crm['profiles']: PROF.setdefault(p['user_name'].lower(), p)
NOT_STAFF = {'cs lama', 'sale', 'cs'}  # ghi chú nguồn trong cột Sale, không phải tên người
TELE = ('telesales', 'telesales_leader')
def staff_of(raw, depts=None):
    k = M.staff_key(raw)
    if not k or k in NOT_STAFF: return None
    p = PROF.get((M.STAFF_ALIASES.get(k) or k).lower())
    return p if p and (depts is None or p['department'] in depts) else None
def lost_name(raw): return M.staff_key(raw) not in NOT_STAFF and not staff_of(raw)

crm_cust = {}
for c in crm['customers']:
    if c['deleted_at']: continue
    k, _ = N.phone_key(c['phone'])
    if k: crm_cust[k] = c
def wib_date(ts): return (dt.datetime.fromisoformat(ts) + dt.timedelta(hours=7)).date()
crm_appt_days = {(a['customer_id'], wib_date(a['scheduled_at'])) for a in crm['appointments'] if not a['deleted_at']}
crm_card_days = collections.defaultdict(list)
for c in crm['cards']:
    if not c['cancelled_at']: crm_card_days[c['customer_id']].append((wib_date(c['created_at']), c['code']))

# ───────────── Đọc sheet ─────────────
recs = [r for r in N.load() if r['phone_key']]
TAB_RANK = lambda tab, group: 0 if group == 'appt' else {'CS DATA 2': 1, 'CS DATA': 2}.get(tab, 3)

# ───────────── Khối tiền → giao dịch ─────────────
def money_date(raw, r):
    d, _ = N.parse_date(raw, r['date'].year, r['date'].month) if raw else (None, '')
    return d

def dp_date(raw, r):
    """Cọc luôn trước buổi làm: 'd/m' đoán ra sau ngày dòng > 3 ngày (vd '5/1' trong tab 12) → lùi 1 năm."""
    d = money_date(raw, r)
    if d and d > r['date'] + dt.timedelta(days=3):
        try: d = d.replace(year=d.year - 1)
        except ValueError: d = None
    return d if d and d <= r['date'] + dt.timedelta(days=3) else r['date']

def make_txn(r, i, b):
    t = dict(r=r, i=i, b=b, ref=f"{r['tab']}!{r['row']}#{i}", reasons=[], pending=[], dups=[])
    t['paid'] = [(a, money_date(d, r) or r['date']) for a, d in b['paid']]
    p = b['price']
    t['voucher'] = b['voucher']
    if p is not None and t['paid']:
        over = b['dp'] + sum(a for a, _ in t['paid']) - (p - b['voucher'])
        # NV trả lời câu 6: voucher chỉ là mồi (giá đã nâng sẵn) → thu đủ giá gốc nghĩa là không trừ voucher.
        if over > 0 and over == b['voucher']: t['voucher'] = 0
        # Paid = trả đủ (đã gồm cọc) hoặc phần còn lại sau cọc → thu dư đúng bằng Dp: Paid cuối đã gồm Dp.
        elif over > 0 and over == b['dp'] and t['paid'][-1][0] > b['dp']:
            t['paid'][-1] = (t['paid'][-1][0] - b['dp'], t['paid'][-1][1])
    # Dp → 1 lần thanh toán ghi chú 'Dp' (CRM: cọc chỉ nằm ở customers.deposit_amount, thẻ sheet không trừ cọc)
    t['pays'] = ([(b['dp'], dp_date(b['dp_date'], r), 'Sheet: Dp')] if b['dp'] else []) + [(a, d, 'Sheet') for a, d in t['paid']]
    t['first'] = min((d for _, d in t['paid']), default=None) or money_date(b['dp_date'], r) or r['date']
    t['due'] = None if p is None else p - t['voucher'] - b['dp'] - sum(a for a, _ in t['paid'])
    # tiền
    if p is None or p <= 0: t['reasons'].append('Không có Price')
    elif min([p] + [a for a, _ in t['paid']]) < 50_000: t['reasons'].append('Số tiền < 50.000 — nghi đọc sai')
    elif not t['paid'] and not b['dp']: t['reasons'].append('Có Price nhưng chưa ghi thu đồng nào')
    elif t['due'] < 0: t['reasons'].append(f"Thu vượt giá {-t['due']:,}")
    elif t['due'] > 0 and b['sisa'] != t['due']: t['reasons'].append(f"Còn thiếu {t['due']:,} nhưng Sisa không ghi / không khớp")
    for f in b['flags']:
        if f.startswith('bad-number'): t['reasons'].append('Số tiền sai định dạng: ' + f.split(':', 1)[1])
        if f == 'price-twice': t['reasons'].append('Price ghi 2 lần')
    # Trả góp: Paid các tháng trước ngày dòng là bình thường. Chỉ nghi: Paid sau ngày dòng > 31 ngày, hoặc trước > 300 ngày (gõ sai năm).
    far = [d for _, d in t['paid'] if (d - r['date']).days > 31 or (r['date'] - d).days > 300]
    if far: t['reasons'].append(f"Ngày Paid bất thường so với ngày dòng ({far[0]})")
    # dịch vụ
    toks = M.split_services(b['service'])
    if not toks: t['pending'].append('(thiếu dòng Service)')
    t['toks'] = []
    paid_toks = [x for x, f in toks if not f]
    def tok_price(tok):  # giá riêng của DV: giá con cùng tên, hoặc cả Price khi khối chỉ có 1 DV tính tiền
        sub = next((a for n, a in b['subprices'] if M.map_service(n)[0] == M.map_service(tok)[0]), None)
        return sub if sub is not None else p if paid_toks == [tok] else None
    for tok, free in toks:
        name, _ = M.map_service(tok)
        if name in M.BY_PRICE:
            if free and name == 'RETOUCH': continue  # retouch miễn phí = buổi đi kèm mực, không phải DV riêng
            name = M.BY_PRICE[name](None if free else tok_price(tok)) or ('?' if name == 'HAIRSTROKE' else None)
        for nm in name if isinstance(name, tuple) else (name,):
            svc = service_of(nm)
            if not svc: t['pending'].append(tok + (' [CRM chưa có]' if nm is None else ' [sản phẩm]' if nm == 'PRODUCT' else ' [không nhận ra]'))
            t['toks'].append((tok, free, svc))
    return t

def items_of(t):
    """→ [(service, price)] tổng = Price. Có giá con khớp tổng & nhận ra hết → theo giá con; không → DV đầu nhận cả giá."""
    b, toks = t['b'], t['toks']
    subs = [(M.map_service(n)[0], a) for n, a in b['subprices']]
    if subs and all(a is not None and service_of(n) for n, a in subs) and sum(a for _, a in subs) == b['price']:
        out = [(service_of(n), a) for n, a in subs]
        have = {s['id'] for s, _ in out}
        return out + [(s, 0) for _, _, s in toks if s['id'] not in have]
    priced = [s for _, free, s in toks if not free] or [toks[0][2]]
    out, given = [], False
    for _, free, s in toks:
        if not given and s is priced[0] and not free: out.append((s, b['price'])); given = True
        else: out.append((s, 0))
    if not given: out[0] = (out[0][0], b['price'])
    return out

# Thẻ đã đẩy lên CRM ở đợt trước: {sheet_ref: mã SH} (lấy từ DB) — giữ mã cũ, thẻ mới đánh số tiếp
IMPORTED_PATH = os.path.join(HERE, 'data', 'imported_cards.json')
IMPORTED = json.load(open(IMPORTED_PATH, encoding='utf-8')) if os.path.exists(IMPORTED_PATH) else {}

txns = []
for r in recs:
    if not r['date'] or not r['ket'].strip(): continue
    for i, b in enumerate(N.parse_ket(r['ket'])):
        if b['price'] is None and not b['paid'] and not b['dp']: continue
        txns.append(make_txn(r, i, b))

# gộp trùng giữa các tab: cùng SĐT + Price, ngày thu đầu ± 3 ngày, tên giống → giữ bản tốt nhất
groups = collections.defaultdict(list)
for t in txns:
    if t['b']['price']: groups[(t['r']['phone_key'], t['b']['price'])].append(t)
for items in groups.values():
    items.sort(key=lambda t: t['first'])
    clusters = []
    for t in items:
        for cl in clusters:
            if abs((t['first'] - cl[0]['first']).days) <= 3 and same_person(t['r']['name'], cl[0]['r']['name']):
                cl.append(t); break
        else: clusters.append([t])
    for cl in clusters:
        if len(cl) < 2: continue
        # bản tốt nhất: không lỗi > ghi thu nhiều nhất (bản cập nhật trả góp) > tab lịch hẹn > CS DATA 2 > …
        cl.sort(key=lambda t: (t['ref'] not in IMPORTED, bool(t['reasons'] or t['pending']), -sum(a for a, _, _ in t['pays']), TAB_RANK(t['r']['tab'], t['r']['group']), t['r']['tab'], t['r']['row']))
        for t in cl[1:]: t['dup_of'] = cl[0]['ref']
        cl[0]['dups'] = [t['ref'] for t in cl[1:]]

# Nâng cấp / chép lại: ô sau ghi lại các lần thu của ô trước (vd 9D 5tr tháng 1 → nâng lên NSB 6tr tháng 5,
# ô mới ghi "Paid 5tr (17/1) + Paid 1tr (28/5)"). Thẻ trước nằm gọn trong thẻ sau → bỏ thẻ trước; trùng một phần → duyệt tay.
by_cust = collections.defaultdict(list)
for t in txns:
    if not t.get('dup_of') and t['pays']: by_cust[t['r']['phone_key']].append(t)
for ts_ in by_cust.values():
    ts_.sort(key=lambda t: (max(d for _, d, _ in t['pays']), t['ref']))
    for i, early in enumerate(ts_):
        mine = collections.Counter((a, d) for a, d, _ in early['pays'])
        for late in ts_[i + 1:]:
            if late.get('dup_of') or late is early: continue
            theirs = collections.Counter((a, d) for a, d, _ in late['pays'])
            if not (mine & theirs): continue
            if not (mine - theirs):
                early['dup_of'] = late['ref']; late.setdefault('upgraded_from', []).append(early)
            else:
                msg = f"Trùng lần thu với {{}} — nâng cấp / chép lại?"
                early['reasons'].append(msg.format(late['ref'])); late['reasons'].append(msg.format(early['ref']))
            break

for t in txns:
    c = crm_cust.get(t['r']['phone_key'])
    hit = c and next((code for d, code in crm_card_days[c['id']] if abs((d - t['first']).days) <= 7), None)
    if hit: t['crm_overlap'] = hit
    t['wave'] = ('dup' if t.get('dup_of') else 'crm' if hit else 'money' if t['reasons'] else 'service' if t['pending'] else 'wave1')

def money_row(t):
    r, b = t['r'], t['b']
    return [r['tab'], r['row'], r['name'], N.format_phone(r['phone_key']), r['date'], b['service'], b['price'], t['voucher'], b['dp'],
            ' + '.join(f"{a:,} ({d})" for a, d in t['paid']), b['sisa'], t['due'], '; '.join(t['reasons']), '; '.join(t['pending']),
            ', '.join(t['dups']), r['ket'][:1500]]
MONEY_HDR = ['tab', 'dong', 'ten', 'sdt', 'ngay', 'dich_vu', 'price', 'voucher', 'dp', 'paid', 'sisa', 'con_no_tinh', 'ly_do_tien', 'dv_cho', 'ban_chep_khac', 'o_goc']
SUGGEST = [('Thu vượt', 'Kiểm tra Paid đã gồm Dp chưa / voucher có trừ thật không (câu hỏi 6)'),
           ('Còn thiếu', 'Bổ sung dòng Paid còn thiếu, hoặc ghi Sisa nếu khách còn nợ'),
           ('chưa ghi thu', 'Khách chưa trả hay quên ghi Paid? Ghi Paid / Dp có ngày'),
           ('Không có Price', 'Bổ sung Price'), ('sai định dạng', 'Sửa số tiền (vd 10.00.000 → 1.000.000)'),
           ('2 lần', 'Giữ 1 dòng Price'), ('Ngày Paid bất thường', 'Sửa ngày trong ngoặc của Paid (sai năm / tháng?)'),
           ('Trùng lần thu', 'Xem 2 ô: nếu là nâng cấp, ô sau ghi đủ các lần thu cũ; nếu chép nhầm, xoá dòng thừa')]
def suggest(t): return ' | '.join(s for k, s in SUGGEST if any(k in x for x in t['reasons']))
write('money_to_fix.csv', MONEY_HDR + ['goi_y'], [money_row(t) + [suggest(t)] for t in txns if t['wave'] == 'money'])
write('services_pending.csv', MONEY_HDR, [money_row(t) for t in txns if t['wave'] == 'service'])

# ───────────── Khách ─────────────
by_key = collections.defaultdict(list)
for r in recs: by_key[r['phone_key']].append(r)
wave1 = [t for t in txns if t['wave'] == 'wave1']
paid_keys = {t['r']['phone_key'] for t in txns if t['wave'] != 'dup' and (t['paid'] or t['b']['dp'])}

def note(text, at): return {'id': uid('note:' + text + str(at)), 'at': f'{at}T00:00:00{WIB}:00', 'by': 'Sheet', 'by_id': None, 'title': None, 'text': text}

customers, existing, no_date = [], [], []
for k, rs in by_key.items():
    dates = sorted(r['date'] for r in rs if r['date'])
    names = collections.Counter(r['name'].replace('~', '').strip() for r in rs if r['name'].strip(' ~'))
    main = max(names, key=lambda n: (names[n], len(n))) if names else ''
    others = [n for n in names if not same_person(main, n)]
    latest = sorted(rs, key=lambda r: r['date'] or dt.date.min, reverse=True)
    tele = next((p for r in latest if (p := staff_of(r['tele_raw'], TELE))), None)
    sales = next((p for r in latest if (p := staff_of(r['sales_raw'], ('sales',)) or staff_of(r['tele_raw'], ('sales',)))), None)
    lost = sorted({r['tele_raw'] for r in rs if r['tele_raw'] and lost_name(r['tele_raw'])})
    extra_phones = sorted({re.sub(r'\D', '', r['phone_rest']) for r in rs if re.search(r'\d{6}', r['phone_rest'] or '')})
    sessions = [{'date': str(r['date']) if r['date'] else None, 'tab': r['tab'], 'row': r['row'], 'service': r['service_raw'],
                 'steps': r['sessions'], 'note': r['notes']} for r in rs if r['sessions']]
    lines = []
    if others: lines.append('Tên khác dùng SĐT này: ' + ', '.join(others))
    if extra_phones: lines.append('Số khác: ' + ', '.join(extra_phones))
    if lost: lines.append('Telesales cũ (chưa có tài khoản): ' + ', '.join(lost))
    first = dates[0] if dates else None
    c = crm_cust.get(k)
    if c:
        lines.insert(0, f'Có lịch sử trên sheet cũ ({len(rs)} dòng, {first} → {dates[-1] if dates else "?"})')
        existing.append(dict(id=c['id'], key=k, notes=[note('[Sheet] ' + '\n'.join(lines), first or dt.date(2026, 12, 7))], sessions=sessions))
        continue
    if not first: no_date.append((k, main)); continue
    arrived = any(M.map_confirm(r['confirm_raw'])[0] and M.map_confirm(r['confirm_raw'])[0][0] == 'done_or_arrived' for r in rs if r['group'] == 'appt')
    src = next((s for r in latest if (s := M.map_source(r['source_raw']))), None)
    cats = []
    for r in rs:
        for x in M.map_categories(r['service_raw']):
            if x not in cats: cats.append(x)
    customers.append(dict(
        id=uid('cust:' + k), ref='cust:' + k, key=k, full_name=main or N.format_phone(k), phone=N.format_phone(k),
        source=src or 'whatsapp', stage='purchase' if k in paid_keys else 'show_up' if arrived or any(r['group'] == 'cs' for r in rs) else 'booked',
        staff_id=tele and tele['id'], sales_id=sales and sales['id'], created=first, cats=cats, sessions=sessions,
        notes=[note('[Sheet] ' + '\n'.join(lines), first)] if lines else []))
cust_id = {c['key']: c['id'] for c in customers} | {c['key']: c['id'] for c in existing}

# ───────────── Lịch hẹn (tab JANJI / LỊCH HẸN) ─────────────
def booking_text(v):
    """Cột 'Booking hari': số ngày Excel → dd/mm/yyyy; SĐT dạng 8.14E10 → bỏ định dạng khoa học; còn lại giữ nguyên."""
    if re.fullmatch(r'4\d{4}(\.0)?', v): d, _ = N.parse_date(v); return d.strftime('%d/%m/%Y') if d else v
    if re.fullmatch(r'\d\.\d+E\d+', v): return N.format_phone(str(int(float(v))))
    return v

STATUS_RANK = {'done_or_arrived': 0, 'cancelled': 1, 'rescheduled': 2, 'waiting': 3}
by_day = collections.defaultdict(list)
for r in recs:
    if r['group'] == 'appt' and r['date'] and r['phone_key'] in cust_id: by_day[(r['phone_key'], r['date'])].append(r)
has_card_row = {(t['r']['tab'], t['r']['row']) for t in wave1}
appts, appt_skip = [], 0
for (k, d), rs in by_day.items():
    cid = cust_id[k]
    if (cid, d) in crm_appt_days: appt_skip += 1; continue
    def st(r): m, _ = M.map_confirm(r['confirm_raw']); return m or ('waiting', 'pending')
    r = min(rs, key=lambda r: (STATUS_RANK[st(r)[0]], r['tab'], r['row']))
    vs, bc = st(r)
    texts = []
    for x in rs:
        parts = [f"[Sheet {x['tab']}!{x['row']}]"]
        if x['confirm_raw']: parts.append('Konfirmasi: ' + x['confirm_raw'])
        if x['sales_raw']: parts.append('Booking hari: ' + booking_text(x['sales_raw']))
        if x['service_raw']: parts.append('Service: ' + x['service_raw'])
        if x['notes']: parts.append('Notes: ' + x['notes'])
        if x['ket'].strip() and (x['tab'], x['row']) not in has_card_row: parts.append('KETERANGAN: ' + x['ket'].strip()[:1500])
        texts.append('\n'.join(parts))
    tele = staff_of(r['tele_raw'], TELE); sales = staff_of(r['sales_raw'], ('sales',)) or staff_of(r['tele_raw'], ('sales',))
    appts.append(dict(id=uid(f"{r['tab']}!{r['row']}"), ref=f"{r['tab']}!{r['row']}", customer_id=cid,
                      at=f"{d} {r['time'] or '00:00'}:00{WIB}", status='arrived' if vs == 'done_or_arrived' else vs, confirm=bc,
                      staff_id=tele and tele['id'], sales_id=sales and sales['id'], cats=M.map_categories(r['service_raw']),
                      created=r.get('booked_on') or d, notes=[note(x, d) for x in texts]))

# ───────────── Thẻ đợt 1 ─────────────
wave1.sort(key=lambda t: (t['ref'] not in IMPORTED, t['first'], t['ref']))
missing = sorted(set(IMPORTED) - {t['ref'] for t in wave1})
assert not missing, f'thẻ đã nhập không còn trong đợt này: {missing[:5]}'
next_no = max((int(c[2:]) for c in IMPORTED.values()), default=0)
cards = []
for n, t in enumerate(wave1, 1):
    r, b = t['r'], t['b']
    items = items_of(t)
    assert sum(p for _, p in items) == b['price'], t['ref']
    head = f"[Sheet {r['tab']}!{r['row']}]" + (f" (cũng chép ở {', '.join(t['dups'])})" if t['dups'] else '')
    for e in t.get('upgraded_from', []):
        head += f"\nNâng cấp từ {e['ref']}: {e['b']['service']} — {e['b']['price'] or 0:,}"
    cards.append(dict(id=uid(t['ref']), ref=t['ref'], code=IMPORTED.get(t['ref']) or f'SH{next_no + n - len(IMPORTED):05d}', new=t['ref'] not in IMPORTED, customer_id=cust_id[r['phone_key']], voucher=t['voucher'],
                      created=t['first'], note=(head + '\n' + r['ket'].strip())[:10000], items=items, method=b['method'] or 'cash', pays=t['pays'], t=t))
write('wave1_cards.csv', ['code', 'tab', 'dong', 'ten', 'sdt', 'ngay', 'items', 'voucher', 'dp', 'paid', 'con_no'],
      [(c['code'], c['t']['r']['tab'], c['t']['r']['row'], c['t']['r']['name'], N.format_phone(c['t']['r']['phone_key']), c['created'],
        ' + '.join(f"{s['name']}={p:,}" for s, p in c['items']), c['voucher'], c['t']['b']['dp'], ' + '.join(f'{a:,} ({d}{", Dp" if "Dp" in n else ""})' for a, d, n in c['pays']), c['t']['due'])
       for c in cards])

# ───────────── Tóm tắt ─────────────
waves = collections.Counter(t['wave'] for t in txns)
mon = collections.Counter()
for c in cards:
    for a, d, _ in c['pays']: mon[d.strftime('%Y-%m')] += a
summary = [
    f"Khách mới: {len(customers)} | khách CRM cập nhật lịch sử: {len(existing)} | bỏ (không có ngày nào): {len(no_date)}",
    f"Giai đoạn khách mới: {dict(collections.Counter(c['stage'] for c in customers))}",
    f"Lịch hẹn: {len(appts)} | bỏ vì CRM đã có lịch cùng ngày: {appt_skip} | trạng thái: {dict(collections.Counter(a['status'] for a in appts))}",
    f"Khối giao dịch: {len(txns)} → {dict(waves)}",
    "  wave1 = đợt 1 | money = money_to_fix.csv | service = services_pending.csv | dup = bản chép ở tab khác | crm = trùng thẻ CRM ±7 ngày",
    f"Thẻ đợt 1: {len(cards)} | dòng DV: {sum(len(c['items']) for c in cards)} | thanh toán (gồm Dp): {sum(len(c['pays']) for c in cards)}",
    f"Tổng giá trị thẻ đợt 1: {sum(c['t']['b']['price'] - c['voucher'] for c in cards):,} | đã thu (Dp + Paid): {sum(mon.values()):,}",
    'Doanh thu đợt 1 theo tháng thu tiền (Dp theo ngày cọc):'] + [f'   {k}  {mon[k]:>15,}' for k in sorted(mon)]
# Đối chiếu sổ kế toán: tiền thu theo tháng của MỌI giao dịch sheet sau gộp trùng (đợt 1 + chờ duyệt)
by_m = collections.defaultdict(collections.Counter)
for t in txns:
    if t['wave'] in ('wave1', 'money', 'service'):
        for a, d, _ in t['pays']: by_m[d.strftime('%Y-%m')][t['wave']] += a
write('doi_chieu_thang.csv', ['thang', 'dot1', 'cho_ke_toan', 'cho_dich_vu', 'tong_sheet_sau_gop_trung'],
      [(m, c['wave1'], c['money'], c['service'], sum(c.values())) for m, c in sorted(by_m.items())])
summary += ['', 'Đối chiếu theo tháng thu (triệu): đợt 1 | chờ kế toán | chờ DV | tổng sheet sau gộp trùng'] + [
    f"   {m}  {c['wave1'] / 1e6:9.1f} | {c['money'] / 1e6:7.1f} | {c['service'] / 1e6:7.1f} | {sum(c.values()) / 1e6:9.1f}" for m, c in sorted(by_m.items())]
open(os.path.join(OUT, 'summary.txt'), 'w', encoding='utf-8').write('\n'.join(summary) + '\n')
print('\n'.join(summary))

# ───────────── SQL ─────────────
def q(v):
    if v is None: return 'null'
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, int): return str(v)
    return "'" + str(v).replace("'", "''") + "'"
def qj(v): return q(json.dumps(v, ensure_ascii=False)) + '::jsonb'
def qa(v, t): return f"array[{','.join(q(x) for x in v)}]::{t}[]" if v else f"'{{}}'::{t}[]"
def ts(d, h='09:00'): return q(f'{d} {h}:00{WIB}')

ORPHAN_CHECK = """do $$ begin
  if exists (select 1 from clinic_appointments a where a.sheet_ref is not null and not exists (select 1 from customers c where c.id = a.customer_id))
  or exists (select 1 from treatment_cards t where t.sheet_ref is not null and not exists (select 1 from customers c where c.id = t.customer_id))
  or exists (select 1 from treatment_card_items i where not exists (select 1 from treatment_cards t where t.id = i.card_id))
  or exists (select 1 from treatment_card_payments p where not exists (select 1 from treatment_cards t where t.id = p.card_id))
  then raise exception 'sheet_import_orphan: có dòng trỏ tới khách / thẻ không tồn tại — dừng lô'; end if;
end $$;"""

def build_stmts(customers, existing, appts, cards):
  stmts = []  # (nhóm, câu lệnh)
  def bulk(group, head, rows, tail, size=150):
      for i in range(0, len(rows), size):
          stmts.append((group, head + '\n' + ',\n'.join(rows[i:i + size]) + '\n' + tail + ';'))

  bulk('customers', 'insert into customers (id, full_name, phone, source, stage, staff_id, sales_id, first_contact, notes, service_categories, created_at, updated_at, sheet_ref, sheet_sessions) values',
       [f"({q(c['id'])}, {q(c['full_name'])}, {q(c['phone'])}, {q(c['source'])}, {q(c['stage'])}, {q(c['staff_id'])}, {q(c['sales_id'])}, "
        f"{ts(c['created'])}, {qj(c['notes'])}, {qa(c['cats'], 'text')}, {ts(c['created'])}, {ts(c['created'])}, {q(c['ref'])}, {qj(c['sessions'])})" for c in customers],
       'on conflict (sheet_ref) where sheet_ref is not null do nothing')
  bulk('customers', 'update customers c set sheet_sessions = v.s, notes = c.notes || v.n from (values',
       [f"({q(c['id'])}::uuid, {qj(c['sessions'])}, {qj(c['notes'])})" for c in existing],
       ") v(id, s, n) where c.id = v.id and not c.notes @> '[{\"by\": \"Sheet\"}]'::jsonb")
  bulk('appointments', 'insert into clinic_appointments (id, customer_id, scheduled_at, checked_in, staff_id, sales_id, booking_confirm, service_categories, visit_status, notes, created_by, created_at, updated_at, sheet_ref) values',
       [f"({q(a['id'])}, {q(a['customer_id'])}, {q(a['at'])}, {q(a['status'] == 'arrived')}, {q(a['staff_id'])}, {q(a['sales_id'])}, {q(a['confirm'])}, "
        f"{qa(a['cats'], 'text')}, {q(a['status'])}, {qj(a['notes'])}, null, {ts(a['created'])}, {ts(a['created'])}, {q(a['ref'])})" for a in appts],
       'on conflict (sheet_ref) where sheet_ref is not null do nothing')
  bulk('cards', 'insert into treatment_cards (id, code, customer_id, voucher_amount, note, created_by, created_at, updated_at, sheet_ref) values',
       [f"({q(c['id'])}, {q(c['code'])}, {q(c['customer_id'])}, {c['voucher']}, {q(c['note'])}, null, {ts(c['created'])}, {ts(c['created'])}, {q(c['ref'])})" for c in cards],
       'on conflict (sheet_ref) where sheet_ref is not null do nothing', size=100)
  bulk('cards', 'insert into treatment_card_items (id, card_id, service_id, price, sessions, created_by, created_at) values',
       [f"({q(uid(c['ref'] + '/i' + str(j)))}, {q(c['id'])}, {q(s['id'])}, {p}, 1, null, {ts(c['created'])})" for c in cards for j, (s, p) in enumerate(c['items'])],
       'on conflict (id) do nothing', size=400)
  bulk('cards', 'insert into treatment_card_payments (id, card_id, amount, method, paid_at, note, created_by, created_at) values',
       [f"({q(uid(c['ref'] + '/p' + str(j)))}, {q(c['id'])}, {a}, {q(c['method'])}, {ts(d, '12:00')}, {q(n)}, null, {ts(d, '12:00')})" for c in cards for j, (a, d, n) in enumerate(c['pays'])],
       'on conflict (id) do nothing', size=400)
  return stmts

# ───────────── Kiểm toàn bộ dữ liệu trước khi sinh SQL (FK / khoá duy nhất / CHECK của DB) ─────────────
crm_phones = {c['phone'] for c in crm['customers'] if not c['deleted_at']}
all_cust = {c['id'] for c in customers} | {c['id'] for c in existing}
def uniq(xs, what):
    d = [x for x, n in collections.Counter(xs).items() if n > 1]
    assert not d, f'{what} trùng: {d[:5]}'
uniq([c['phone'] for c in customers], 'SĐT khách mới'); assert not crm_phones & {c['phone'] for c in customers}, 'SĐT đã có trên CRM'
uniq([c['ref'] for c in customers] + [a['ref'] for a in appts] + [c['ref'] for c in cards], 'sheet_ref')
uniq([(a['customer_id'], a['at']) for a in appts], 'lịch hẹn (khách, giờ)')
uniq([c['code'] for c in cards], 'mã thẻ')
assert all(a['customer_id'] in all_cust for a in appts) and all(c['customer_id'] in all_cust for c in cards), 'FK khách'
assert all(c['stage'] in ('booked', 'show_up', 'purchase') and c['source'] in ('whatsapp', 'instagrams') for c in customers)
assert all(a['status'] in ('waiting', 'arrived', 'rescheduled', 'cancelled') and a['confirm'] in ('pending', 'confirmed') for a in appts)
assert all(len(c['note']) <= 10000 and c['voucher'] >= 0 and c['method'] in ('cash', 'bank', 'card') for c in cards)
assert all(p >= 0 for c in cards for _, p in c['items']) and all(a > 0 and len(n) <= 2000 for c in cards for a, _, n in c['pays'])
assert all(sum(p for _, p in c['items']) - c['voucher'] - sum(a for a, _, _ in c['pays']) == c['t']['due'] for c in cards), 'tiền thẻ'
print('Kiểm dữ liệu: OK')

stmts = build_stmts(customers, existing, appts, cards)

for f in os.listdir(SQL): os.remove(os.path.join(SQL, f))
LIMIT = 700_000
files, buf, size = [], [], 0
for g, s in stmts:
    if buf and (size + len(s.encode()) > LIMIT or buf[-1][0] != g): files.append(buf); buf, size = [], 0
    buf.append((g, s)); size += len(s.encode())
if buf: files.append(buf)
for n, fb in enumerate(files, 1):
    body = '\n\n'.join(s for _, s in fb)
    with open(os.path.join(SQL, f'{n:03d}_{fb[0][0]}.sql'), 'w', encoding='utf-8') as f:
        f.write(f"-- sheet-legacy-import lô {n}/{len(files)} ({fb[0][0]}). Chạy SAU migration 20261207100000, theo thứ tự số file.\n"
                "-- replica: tắt trigger thông báo / log / guard trong lô (dữ liệu đã kiểm ở build.py); kiểm mồ côi cuối lô.\n"
                f"begin;\nset local session_replication_role = replica;\n\n{body}\n\n{ORPHAN_CHECK}\ncommit;\n")
open(os.path.join(SQL, 'undo.sql'), 'w', encoding='utf-8').write("""-- Hoàn tác toàn bộ import sheet (giữ nguyên dữ liệu CRM). FK bật → nếu ai đã gắn dữ liệu CRM vào khách sheet, lệnh sẽ báo lỗi thay vì xoá mất.
begin;
delete from treatment_card_payments where card_id in (select id from treatment_cards where sheet_ref is not null);
delete from treatment_card_items where card_id in (select id from treatment_cards where sheet_ref is not null);
delete from treatment_cards where sheet_ref is not null;
delete from clinic_appointments where sheet_ref is not null;
delete from customers where sheet_ref is not null;
update customers set sheet_sessions = '[]'::jsonb,
  notes = coalesce((select jsonb_agg(n) from jsonb_array_elements(notes) n where n->>'by' is distinct from 'Sheet'), '[]'::jsonb)
where notes @> '[{"by": "Sheet"}]'::jsonb or sheet_sessions <> '[]'::jsonb;
commit;
""")
print(f'SQL: {len(files)} file trong out/sql/ (+ undo.sql)')

# ───────────── Lô mẫu chạy thử (begin … rollback) ─────────────
def pick(pred, n): return [c for c in cards if pred(c)][:n]
sample_cards = pick(lambda c: any('Dp' in n for _, _, n in c['pays']) and len(c['items']) > 1, 2)     + pick(lambda c: c['t']['due'] > 0, 1) + pick(lambda c: c['customer_id'] in {e['id'] for e in existing}, 1)
s_cust_ids = {c['customer_id'] for c in sample_cards}
s_cust_ids |= {next(c['id'] for c in customers if c['stage'] == 'booked'), next(e['id'] for e in existing if e['sessions'])}
s_stmts = build_stmts([c for c in customers if c['id'] in s_cust_ids], [e for e in existing if e['id'] in s_cust_ids],
                      [a for a in appts if a['customer_id'] in s_cust_ids], sample_cards)
mig = open(os.path.join(HERE, '..', '..', 'supabase', 'migrations', '20261207100000_sheet_legacy_import.sql'), encoding='utf-8').read()
ids = ', '.join(q(i) for i in s_cust_ids)
open(os.path.join(OUT, 'sample_dryrun.sql'), 'w', encoding='utf-8').write(f"""begin;
{mig}
set local session_replication_role = replica;
{chr(10).join(x for _, x in s_stmts)}
{ORPHAN_CHECK}
set local session_replication_role = origin;
select (select count(*) from customers where id in ({ids})) khach,
       (select count(*) from customers where id in ({ids}) and sheet_sessions <> '[]'::jsonb) co_buoi_lam,
       (select count(*) from clinic_appointments where sheet_ref is not null) lich_hen,
       (select count(*) from treatment_cards where sheet_ref is not null) the,
       (select count(*) from treatment_card_items i join treatment_cards t on t.id = i.card_id where t.sheet_ref is not null) dong_dv,
       (select coalesce(sum(p.amount), 0) from treatment_card_payments p join treatment_cards t on t.id = p.card_id where t.sheet_ref is not null) da_thu,
       {sum(a for c in sample_cards for a, _, _ in c['pays'])} da_thu_ky_vong;
rollback;
""")
print('Lô mẫu:', len(s_cust_ids), 'khách,', len(sample_cards), 'thẻ →', round(os.path.getsize(os.path.join(OUT, 'sample_dryrun.sql')) / 1024), 'KB')
