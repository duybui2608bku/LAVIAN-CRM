"""Đẩy dữ liệu đợt 1 (cùng giá trị / id với out/sql) lên bảng tạm public._sheet_import_staging qua REST (secret key ở máy).
Bảng tạm chỉ chứa dữ liệu; việc chuyển vào bảng thật là 1 câu SQL cố định chạy riêng (xem stage_apply.sql).

python -I scripts/sheet-import/push_stage.py           # xoá dữ liệu cũ trong bảng tạm rồi đẩy lại
python -I scripts/sheet-import/push_stage.py cards     # đợt sau: chỉ thẻ mới (chưa có trong data/imported_cards.json)
"""
import json, os, runpy, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
g = runpy.run_path(os.path.join(HERE, 'build.py'), run_name='build')
uid, WIB = g['uid'], '+07:00'
ts = lambda d, h='09:00': f'{d}T{h}:00{WIB}'

CARDS_ONLY = 'cards' in sys.argv[1:]
rows = []
for c in ([] if CARDS_ONLY else g['customers']):
    rows.append(('customers', dict(id=c['id'], full_name=c['full_name'], phone=c['phone'], source=c['source'], stage=c['stage'],
        staff_id=c['staff_id'], sales_id=c['sales_id'], first_contact=ts(c['created']), notes=c['notes'], service_categories=c['cats'],
        created_at=ts(c['created']), updated_at=ts(c['created']), sheet_ref=c['ref'], sheet_sessions=c['sessions'])))
for c in ([] if CARDS_ONLY else g['existing']):
    rows.append(('customer_update', dict(id=c['id'], sheet_sessions=c['sessions'], notes=c['notes'])))
for a in ([] if CARDS_ONLY else g['appts']):
    rows.append(('appointments', dict(id=a['id'], customer_id=a['customer_id'], scheduled_at=a['at'], checked_in=a['status'] == 'arrived',
        staff_id=a['staff_id'], sales_id=a['sales_id'], booking_confirm=a['confirm'], service_categories=a['cats'], visit_status=a['status'],
        notes=a['notes'], created_at=ts(a['created']), updated_at=ts(a['created']), sheet_ref=a['ref'])))
for c in g['cards']:
    if CARDS_ONLY and not c['new']: continue
    rows.append(('cards', dict(id=c['id'], code=c['code'], customer_id=c['customer_id'], voucher_amount=c['voucher'], note=c['note'],
        created_at=ts(c['created']), updated_at=ts(c['created']), sheet_ref=c['ref'])))
    for j, (s, p) in enumerate(c['items']):
        rows.append(('items', dict(id=uid(c['ref'] + '/i' + str(j)), card_id=c['id'], service_id=s['id'], price=p, sessions=1, created_at=ts(c['created']))))
    for j, (a, d, n) in enumerate(c['pays']):
        rows.append(('payments', dict(id=uid(c['ref'] + '/p' + str(j)), card_id=c['id'], amount=a, method=c['method'],
            paid_at=ts(d, '12:00'), note=n, created_at=ts(d, '12:00'))))

env = {}
for line in open(os.path.join(HERE, '..', '..', '.env.local'), encoding='utf-8'):
    if '=' in line and not line.lstrip().startswith('#'):
        k, v = line.strip().split('=', 1); env[k] = v.strip().strip('"').strip("'")
URL, KEY = env['NEXT_PUBLIC_SUPABASE_URL'].rstrip('/') + '/rest/v1/_sheet_import_staging', env['SUPABASE_SECRET_KEY']
H = {'apikey': KEY, 'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json', 'Prefer': 'return=minimal'}
def call(method, url, body=None):
    req = urllib.request.Request(url, data=body, headers=H, method=method)
    try: urllib.request.urlopen(req).read()
    except urllib.error.HTTPError as e: sys.exit(f'{method} lỗi {e.code}: {e.read().decode()[:500]}')

call('DELETE', URL + '?n=gte.0')
for i in range(0, len(rows), 500):
    call('POST', URL, json.dumps([{'kind': k, 'data': d} for k, d in rows[i:i + 500]], ensure_ascii=False).encode())
counts = {}
for k, _ in rows: counts[k] = counts.get(k, 0) + 1
print('Đã đẩy lên bảng tạm:', counts)
