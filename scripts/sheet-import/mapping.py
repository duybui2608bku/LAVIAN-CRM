"""Bảng ánh xạ giá trị sheet → giá trị CRM. Mọi luật ở MỘT chỗ để duyệt / sửa.

Thứ tự luật QUAN TRỌNG: luật cụ thể đứng trước luật chung (vd "Hairstroke 9D + Shading" trước "Hairstroke 9D").
"""
import re

# ── Dịch vụ trong ô KETERANGAN → tên dịch vụ CRM (services.name) ──
# (regex, tên CRM). Tên None = nhận diện được nhưng CHƯA có dịch vụ tương ứng trong CRM → báo cáo.
ALL_LIPS = ('Nano Lip', 'Dark Lip Treatment', 'Lip Spray Removal (plasma)')  # gói nhiều DV → tuple
SERVICE_RULES = [
    (r'hair\s*stroke\s*9\s*d\s*(\+|&|and|mix)\s*shading|9d\s*\+\s*shading', 'Hairstroke 9D + Shading'),
    (r'micro\s*hair\s*stroke', 'Micro Hairstroke'),
    (r'hair\s*stroke\s*9\s*d', 'Hairstroke 9D'),
    (r'hair\s*stroke\s*6\s*d', 'Hairstroke 6D'),
    (r'natural\s*soft\s*brow', 'Natural Soft Brow (best seller)'),
    (r'vip\s*sulam\s*alis', 'VIP Sulam Alis (best seller)'),
    (r'shading\s*ombre|ombre\s*shading|^ombre$|ombre\s*brow|alis\s*ombre', 'Ombre'),
    (r'^shading$|^shading\b(?!.*lip)', 'Shading'),
    (r'nano\s*lip', 'Nano Lip'),
    (r'collagen\s*stem\s*cell', 'Collagen Stem Cell (night / day)'),
    (r'collagen\s*lip', 'Collagen Lip'),
    (r'ombre\s*(effect|lip)', 'Ombre Effect'),
    (r'lipstick\s*effect', 'Lipstick Effect (salmon DNA + spf)'),
    (r'sexy\s*lip', 'Sexy Lip (hyaluronic + stemcell)'),
    (r'dark\s*lip', 'Dark Lip Treatment'),
    (r'plasma|lip\s*spray\s*removal', 'Lip Spray Removal (plasma)'),
    (r'stem\s*cell\s*serum|serum', 'Stem Cell Serum (eyebrow recovery serum)'),
    (r'eyeliner.*laser|laser.*eyeliner', 'eyeliner_treatment:Laser Removal (full treatment)'),
    (r'laser.*(once|1\s*x|sekali)', 'laser:Laser Removal (once)'),
    (r'laser|removal', 'laser:Laser Removal (full treatment)'),
    (r'open\s*eye\s*lid', 'Open Eyelids'),
    (r'wing\s*eyeliner|eyeliner', 'Wing Eyeliner'),
    (r'korea\s*ink', 'Korea Ink (12 months guarantee, 1-2x free retouch)'),
    (r'usa\s*ink', 'USA Ink (6 months guarantee, 1x free retouch)'),
    (r'vietnam\s*ink|vn\s*ink', 'Vietnam Ink (2 months guarantee, 1x free retouch)'),
    (r'grand\s*master', 'Special: Sulam by Grandmaster'),
    (r'cream|balm|silk', 'PRODUCT'),  # mỹ phẩm bán kèm — CRM chưa có
    # NV trả lời (07/12) câu 5: Gold = Collagen Stem Cell night, Silver = day, 500k / hộp
    (r'^(gold|silver|night|day)\b|collagen', 'Collagen Stem Cell (night / day)'),
    (r'vip\s*alis', 'VIP Sulam Alis (best seller)'),
    # câu 4: retouch miễn phí đi kèm mực; retouch tính tiền = mua thêm mực USA (1–1,5 tr) / Korea (2–3 tr)
    (r'retouch.*(refferal|referral)', None),
    (r'retouch', 'RETOUCH'),
    # câu 1–2: "All lips treatment" và "Lips treatment" = Nano Lip + Dark Lip Treatment + Plasma
    (r'all\s*(treatment\s*)?lips?\s*treatm?e?n?|^all\s*treatment|lips?\s*t?r?eatm?e?n|treatment\s*lips?', ALL_LIPS),
    (r'^hairstroke$', 'HAIRSTROKE'),  # câu 3: ≤ 3 tr → 6D, cao hơn → 9D
]

# Tên phụ thuộc giá của chính DV đó (None = không biết giá → chờ duyệt tay)
BY_PRICE = {
    'HAIRSTROKE': lambda p: None if not p else 'Hairstroke 6D' if p <= 3_000_000 else 'Hairstroke 9D',
    'RETOUCH': lambda p: None if not p else 'USA Ink (6 months guarantee, 1x free retouch)' if p <= 1_500_000
               else 'Korea Ink (12 months guarantee, 1-2x free retouch)',
}

def split_services(s):
    """Tách chuỗi 'A + B (Free Laser) & C' → [(token, free?)]. Giữ nguyên combo '9D+Shading'."""
    s = re.sub(r'(?i)(9\s*d)\s*\+\s*(shading)', r'\1 PLUSCOMBO \2', s)
    out = []
    for part in re.split(r'\s*(?:\+|&|,|\band\b|\bdan\b)\s*', s):
        part = part.replace('PLUSCOMBO', '+').strip(' .-:')
        if not part: continue
        frees = re.findall(r'\(\s*free\s+([^)]*)\)', part, re.I)
        base = re.sub(r'\([^)]*\)', '', part).strip()
        if base: out.append((base, False))
        out += [(f.strip(), True) for f in frees]
    return out

TYPOS = [  # sửa lỗi gõ trước khi so luật
    (r'\bha?i?r\s*[a-z]{0,3}?s?t?r?[a-z]?o?k[a-z]{0,2}\b|\bhaistroke\b', 'hairstroke'),  # hairtsroke, hairstoke, haistroke…
    (r'\bbroe\b', 'brow'), (r'\bsell\b', 'cell'),
    (r'shadd?ing|sading', 'shading'),
    (r'korean\s*ink|ink\s*korea', 'korea ink'), (r'ink\s*usa', 'usa ink'),
    (r'^nano$|^nano\s*lips?\b', 'nano lip'),
    (r'remove\s*dark\s*lips?', 'dark lip'),
]

def map_service(token):
    t = token.lower().strip()
    for rx, rep in TYPOS: t = re.sub(rx, rep, t)
    for rx, name in SERVICE_RULES:
        if re.search(rx, t): return (name, rx)
    return ('?', None)

# ── Cột Service (danh mục) → service_categories ──
CATEGORY_RULES = [
    (r'sulam alis|điêu khắc mày|eyebrow|alis', 'alis'),
    (r'laser|xóa mày|tattoo removal', 'laser'),
    (r'sulam bibir|phun môi|thêu môi|lip|bibir', 'bibir'),
    (r'eyeliner|mí mắt', 'eyeliner'),
    (r'plasma', 'lips_treatment'),
]
def map_categories(s):
    cats = []
    for part in re.split(r',', s or ''):
        p = part.lower()
        for rx, c in CATEGORY_RULES:
            if re.search(rx, p):
                if c not in cats: cats.append(c)
                break
    return cats

# ── Konfirmasi di klinik / XÁC NHẬN → (visit_status, booking_confirm) ──
CONFIRM_RULES = [
    (r'sudah\s*datang|đã đến|datang|done|finish', ('done_or_arrived', 'confirmed')),
    (r're\s*-?\s*schedule|reschedule|đổi lịch|dời lịch|rời lịch|resch', ('rescheduled', 'confirmed')),
    (r'cancel|batal|hủy|huỷ|tidak jadi|ko jadi|gak jadi|fail', ('cancelled', 'confirmed')),
    (r'^confirm|xác nhận|^ok', ('waiting', 'confirmed')),
    (r'deposit|^dp', ('waiting', 'confirmed')),
    (r'laser|retouch|consult|konsul|plasma|sulam', ('waiting', 'pending')),  # loại buổi, không phải trạng thái
]
def map_confirm(s):
    t = (s or '').lower().strip()
    if not t: return ('waiting', 'pending'), 'empty'
    for rx, v in CONFIRM_RULES:
        if re.search(rx, t): return v, rx
    return None, None

# ── Nguồn ──
def map_source(s):
    t = (s or '').lower()
    if re.search(r'insta|\big\b', t): return 'instagrams'
    if re.search(r'\bwa\b|whats', t): return 'whatsapp'
    return None  # CS Lama / Facebook / trống → tra tab lead, không có → mặc định whatsapp

# ── Tên nhân viên trong sheet → user_name CRM (bí danh) ──
STAFF_ALIASES = {
    'nasya sale': 'Cut nasya', 'nasya': 'Cut nasya', 'cut nasya': 'Cut nasya',
    'resi': 'Resi', 'angel': 'Angel', 'tiara': 'Tiara', 'zila': 'Zila', 'sabil': 'Sabil', 'ratih': 'Ratih',
}
def staff_key(s): return re.sub(r'\s+', ' ', (s or '').lower()).strip(' .')
