# Mở cửa sổ Edge để NGƯỜI DÙNG tự đăng nhập; lưu phiên vào file khi rời trang /login.
import sys
from playwright.sync_api import sync_playwright
role, out = sys.argv[1], sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=False, args=["--start-maximized"])
    ctx = b.new_context(no_viewport=True, locale="en-US")
    ctx.add_cookies([{"name": "NEXT_LOCALE", "value": "en", "url": "http://localhost:3000"}])
    pg = ctx.new_page()
    pg.goto("http://localhost:3000/login", timeout=180000)
    print("Dang cho ban dang nhap tai khoan", role, "...", flush=True)
    pg.wait_for_url(lambda u: "/login" not in u, timeout=1200000)
    pg.wait_for_timeout(3000)
    ctx.storage_state(path=out)
    print("SAVED", role, pg.url, flush=True)
    b.close()
