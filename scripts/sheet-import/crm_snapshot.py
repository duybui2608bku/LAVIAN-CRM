"""Chụp nhanh dữ liệu CRM (CHỈ ĐỌC) để đối chiếu mapping. Chạy tại máy, đọc key server từ .env.local.

python -I scripts/sheet-import/crm_snapshot.py  →  scripts/sheet-import/data/crm.json
"""
import json, os, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
env = {}
for line in open(os.path.join(ROOT, '.env.local'), encoding='utf-8'):
    if '=' in line and not line.lstrip().startswith('#'):
        k, v = line.strip().split('=', 1)
        env[k] = v.strip().strip('"').strip("'")
URL, KEY = env['NEXT_PUBLIC_SUPABASE_URL'].rstrip('/'), env['SUPABASE_SECRET_KEY']

def get(path):
    out, start = [], 0
    while True:
        req = urllib.request.Request(f'{URL}/rest/v1/{path}', headers={
            'apikey': KEY, 'Authorization': f'Bearer {KEY}', 'Range': f'{start}-{start + 999}'})
        rows = json.load(urllib.request.urlopen(req))
        out += rows
        if len(rows) < 1000: return out
        start += 1000

snap = {
    'customers': get('customers?select=id,full_name,phone,social_name,source,stage,staff_id,sales_id,created_at,deleted_at'),
    'appointments': get('clinic_appointments?select=id,customer_id,scheduled_at,visit_status,deleted_at'),
    'cards': get('treatment_cards?select=id,code,customer_id,created_at,cancelled_at,voucher_amount,deposit_used,'
                 'items:treatment_card_items(price,service_id),payments:treatment_card_payments(amount,paid_at)'),
    'services': get('services?select=id,group_id,name,price,is_active'),
    'profiles': get('profiles?select=id,user_name,department,status'),
}
json.dump(snap, open(os.path.join(ROOT, 'scripts/sheet-import/data/crm.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print({k: len(v) for k, v in snap.items()})
