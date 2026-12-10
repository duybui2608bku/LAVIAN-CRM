(() => {
  // Kịch bản quay video Master (ID — giao diện Bahasa Indonesia, khung điện thoại 390×844 trong iframe) — chạy: await D.seg(id, MS[id], S[id]).
  const D = window.D;
  const MS = __MS__;
  // Con trỏ = chấm chạm ngón tay.
  const cur = document.getElementById("__cur");
  if (cur && !cur.dataset.touch) {
    cur.dataset.touch = "1";
    cur.innerHTML = '<div style="width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(30,24,56,.22);border:2px solid rgba(255,255,255,.95);box-shadow:0 1px 4px rgba(0,0,0,.35)"></div>';
  }
  const vis = (e) => !!e && e.getBoundingClientRect().width > 0;
  const all = (sel, root = document) => [...root.querySelectorAll(sel)].filter(vis);
  const byText = (root, t) => all("*", root).find((e) => e.children.length === 0 && e.innerText?.trim() === t) || null;
  const card = (name) => all(".surface").find((e) => e.innerText.includes(name) && e.getBoundingClientRect().height < 400);
  const segItem = (t) => all("label.ant-segmented-item").find((e) => e.innerText.trim().startsWith(t));
  const tabLink = (t) => all("nav a, nav button").find((e) => e.innerText.trim() === t);
  const aria = (l, root = document) => all(`[aria-label="${l}"]`, root)[0] || null;
  const kpi = (t) => { let p = all("*").find((e) => e.children.length === 0 && e.innerText?.trim() === t && !e.closest("header, nav, .ant-tag, .ant-segmented, .ant-drawer, .ant-modal-wrap")); while (p && p.getBoundingClientRect().height < 50) p = p.parentElement; return p; };
  const box = (a, b) => { const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect(); return { dispatchEvent: () => true, getBoundingClientRect: () => ({ left: Math.min(r1.left, r2.left), top: Math.min(r1.top, r2.top), width: Math.max(r1.right, r2.right) - Math.min(r1.left, r2.left), height: Math.max(r1.bottom, r2.bottom) - Math.min(r1.top, r2.top) }) }; };
  const hl = async (e, ms) => { if (!e) return; await D.move(e, 500); await D.highlight(e, ms); };
  const tap = (e, o) => D.click(e, { ms: 550, after: 600, ...o });
  const closeTop = async () => {
    const m = all(".ant-modal-wrap").pop(); if (m) { const c = m.querySelector(".ant-modal-close"); if (c) { await tap(c, { after: 700 }); return; } }
    const dr = D.drawer(); if (!dr) return;
    const c = dr.querySelector(".ant-drawer-close") || D.btn("Tutup", dr) || D.btn("Batal", dr);
    if (c) await tap(c, { after: 800 });
  };
  const closeAll = async () => { for (let i = 0; i < 4 && (D.drawer() || all(".ant-modal-wrap").length); i++) await closeTop(); };
  // Ảnh mẫu vẽ bằng canvas (realm iframe).
  const mkImg = async (label, after) => {
    const c = document.createElement("canvas"); c.width = 1200; c.height = 900; const g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, 900); gr.addColorStop(0, "#e7c3ad"); gr.addColorStop(1, "#c99e86"); g.fillStyle = gr; g.fillRect(0, 0, 1200, 900);
    g.strokeStyle = after ? "#5c4033" : "#9a7b6b"; g.lineWidth = after ? 40 : 14; g.lineCap = "round";
    g.beginPath(); g.ellipse(600, 560, 360, 190, 0, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.roundRect(40, 40, 560, 110, 18); g.fill();
    g.fillStyle = "#684fd4"; g.font = "bold 56px Segoe UI"; g.fillText(label, 70, 115);
    g.fillStyle = "#fff"; g.font = "38px Segoe UI"; g.fillText("LAVIAN CRM · foto ilustrasi", 60, 850);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
    return new File([blob], "mau.jpg", { type: "image/jpeg" });
  };
  const photoField = (dr, label) => byText(dr, label)?.parentElement || null;
  // Chạm ô ảnh (chỉ hiệu ứng, KHÔNG click thật để khỏi bật hộp chọn file), rồi gắn file vào input của ô đó.
  const addPhotos = async (dr, label, files) => {
    const fld = photoField(dr, label); const tile = fld.querySelector("button");
    await D.move(tile, 550); D.ripple(); await D.sleep(350);
    const input = fld.querySelector('input[type="file"]');
    const dt = new DataTransfer(); for (const f of files) dt.items.add(f);
    input.files = dt.files; input.dispatchEvent(new Event("change", { bubbles: true }));
    await D.waitFor(() => fld.querySelectorAll("img").length > 0 && !fld.querySelector(".ant-spin"), 15000);
  };
  const openDetail = async (name) => {
    if (D.drawer()) return D.drawer();
    const c = card(name); await tap(D.mustBtn("Detail tour", c), { after: 1300 }); return D.drawer();
  };
  const scrollDrawerTo = async (dr, el) => { el.scrollIntoView({ block: "center", behavior: "smooth" }); await D.sleep(650); };

  const S = {};
  S.s00 = async () => {
    await D.move({ x: innerWidth * 0.5, y: innerHeight * 0.45 }, 1200);
    await hl(all("header")[0] || document.body.firstElementChild, 3500); D.unhighlight();
    await hl(card("Putri Demo"), 4000); D.unhighlight();
    await D.move({ x: innerWidth * 0.6, y: innerHeight * 0.7 }, 2000);
  };
  S.s01 = async () => {
    await D.sleep(600);
    await hl(all("nav").pop(), 1800);
    for (const [t, ms] of [["Tour", 2000], ["Riwayat", 2300], ["Dokumen", 1900], ["Menu", 1700]]) await hl(tabLink(t), ms);
  };
  S.s02 = async () => {
    const bell = aria("Notifikasi"); await tap(bell, { after: 1300 });
    const p = all(".ant-popover, .ant-dropdown, .ant-drawer-content-wrapper").filter((x) => !/hidden/.test(x.className)).pop();
    if (p) await D.highlight(p, 4200);
    D.unhighlight(); D.key("Escape"); await D.sleep(300);
    if (all(".ant-popover").some((x) => !/hidden/.test(x.className))) await tap(bell, { after: 400 });
    await closeAll();
    await hl(aria("Akun"), 3000);
  };
  S.s03 = async () => {
    await tap(segItem("Menunggu"), { after: 500 });
    await hl(segItem("Menunggu"), 2500); D.unhighlight();
    await hl(box(card("Putri Demo"), card("Sari Demo")), 3500);
  };
  S.s04 = async () => {
    const c = card("Putri Demo");
    const head = c.firstElementChild; await hl(head, 3500);
    const prev = byText(c, "Teknisi sebelumnya")?.parentElement; await hl(prev, 3800);
    const note = c.querySelector("p.line-clamp-3"); await hl(note, 3500);
  };
  S.s05 = async () => {
    await tap(D.mustBtn("Lihat kartu", card("Putri Demo")), { after: 1500 });
    const dr = D.drawer(); await D.highlight(dr.querySelector(".ant-drawer-body") || dr, 2600); D.unhighlight();
    const j = byText(dr, "Perjalanan tour"); if (j) { await hl(j.closest("section") || j.parentElement.parentElement, 2200); }
    D.unhighlight(); await closeAll();
  };
  S.s06 = async () => {
    const b = D.mustBtn("Ambil tour", card("Putri Demo")); await hl(b, 1200); D.unhighlight();
    await tap(b, { after: 600 });
    const t = await D.waitFor(() => all(".ant-message-notice").pop(), 8000); await D.highlight(t, 1500); D.unhighlight();
    const dr = await D.waitFor(() => D.drawer(), 8000); await D.sleep(700); await D.highlight(dr, 3000);
  };
  S.s07 = async () => {
    await closeAll(); await D.sleep(400);
    for (const [t, ms] of [["Tour", 2000], ["Belum dikonfirmasi", 2000], ["Komisi", 2600]]) await hl(kpi(t), ms);
    const hint = all("*").find((e) => e.children.length === 0 && e.innerText?.trim().startsWith("Terkonfirmasi:")); await hl(hint, 1800);
  };
  S.s08 = async () => {
    const rp = all(".ant-picker")[0]; await hl(rp, 2200); D.unhighlight();
    const inp = all('input[placeholder="Cari pelanggan / telepon"]')[0];
    await D.type(inp, "Putri", 7); await D.sleep(1600);
    D.clear(inp); await D.sleep(500); inp.blur();
  };
  S.s09 = async () => {
    const c = card("Putri Demo"); c.scrollIntoView({ block: "center" }); await D.sleep(300);
    await hl(c, 1400);
    const row = c.children[1]; await hl(row.firstElementChild, 2400); await hl(row.lastElementChild, 2000);
    await hl(D.btn("Detail tour", c), 1600); await hl(D.btn("Kartu · Tambah layanan", c), 1800);
  };
  S.s10 = async () => {
    const dr = await openDetail("Putri Demo");
    const dl = dr.querySelector("dl"); await hl(dl, 2800);
    const tel = dr.querySelector('a[href^="tel:"]'); await hl(tel, 2800);
    const price = byText(dr, "Harga paket (baris kartu)")?.closest(".ant-form-item"); await hl(price, 4000);
  };
  S.s11 = async () => {
    await closeAll();
    const nb = D.btn("Putri Demo", card("Putri Demo")); await tap(nb, { after: 1800 });
    const m = await D.waitFor(() => all(".ant-modal-wrap").pop(), 8000);
    const tab = await D.waitFor(() => all("[role=tab]", m).find((e) => e.innerText.trim() === "Potret"), 8000);
    await D.highlight(m.querySelector(".ant-modal-container, .ant-modal-content") || m, 1800); D.unhighlight();
    await tap(tab, { after: 1300 }); await D.highlight(m.querySelector(".ant-tabs-content-holder") || m, 3000);
    D.unhighlight(); await closeTop();
  };
  S.s12 = async () => {
    const dr = await openDetail("Putri Demo");
    const fld = photoField(dr, "Foto sebelum"); await scrollDrawerTo(dr, fld);
    await addPhotos(dr, "Foto sebelum", [await mkImg("FOTO CONTOH · SEBELUM", false)]);
    await hl(photoField(dr, "Foto sebelum"), 1200);
  };
  S.s13 = async () => {
    const dr = D.drawer();
    const imgs = [await mkImg("FOTO CONTOH · SESUDAH", true), await mkImg("FOTO CONTOH · CLOSE UP", true), await mkImg("FOTO CONTOH · TINTA", true)];
    const a = addPhotos(dr, "Foto sesudah", [imgs[0]]);
    await D.sleep(1600);
    const b = addPhotos(dr, "Foto tambahan", [imgs[1], imgs[2]]);
    await Promise.all([a, b]);
    await hl(box(photoField(dr, "Foto sesudah"), photoField(dr, "Foto tambahan")), 1800);
  };
  S.s14 = async () => {
    const dr = D.drawer(); const fld = photoField(dr, "Foto tambahan");
    await tap(fld.querySelector("button"), { after: 1300 });
    const next = all(".ant-image-preview-switch-right, .ant-image-preview-switch-next")[0];
    if (next) { await tap(next, { after: 1300 }); }
    const trash = aria("Hapus foto ini?"); if (trash) await hl(trash, 2200);
    D.unhighlight(); D.key("Escape"); await D.sleep(500);
    const close = all(".ant-image-preview-close")[0]; if (close && vis(close)) await tap(close, { after: 500 });
    const cam = fld.querySelector('button[aria-label="Tambah foto"], button[aria-label="Ambil foto"]') || photoField(dr, "Foto sebelum").querySelector('button[aria-label="Ambil foto"]');
    await hl(cam, 2200);
  };
  S.s15 = async () => {
    const dr = D.drawer();
    const ta = dr.querySelector('textarea[aria-label="Isi"]'); await scrollDrawerTo(dr, ta);
    const chip = all(".ant-tag-checkable", dr).find((e) => e.innerText.trim() === "Teknis"); if (chip) await tap(chip, { after: 400 });
    await D.type(ta, "Kulit berminyak, tinta menempel baik. Jadwal retouch 30 hari lagi.", 11); await D.sleep(400);
    await tap(D.mustBtn("Tambah catatan", dr), { after: 1800 });
    const n = byText(dr, "Kulit berminyak, tinta menempel baik. Jadwal retouch 30 hari lagi."); if (n) await hl(n.parentElement, 2500);
  };
  S.s16 = async () => {
    const dr = D.drawer(); const b = D.mustBtn("Kembalikan tour", dr); await hl(b, 1800); D.unhighlight();
    await tap(b, { after: 1000 });
    const p = all(".ant-popover, .ant-popconfirm").filter((x) => !/hidden/.test(x.className)).pop();
    if (p) { await D.highlight(p, 3000); D.unhighlight(); await tap(D.mustBtn("Batal", p), { after: 600 }); }
  };
  S.s17 = async () => {
    await closeAll();
    const c = card("Putri Demo"); await tap(D.mustBtn("Kartu · Tambah layanan", c), { after: 1600 });
    const dr = D.drawer(); await D.highlight(dr.querySelector(".ant-drawer-body") || dr, 3000); D.unhighlight();
    const add = D.btn("Tambah layanan", dr); await hl(add, 3000);
  };
  S.s18 = async () => {
    await tap(D.mustBtn("Tambah layanan", D.drawer()), { after: 1600 });
    const f = D.drawer();
    const s = byText(f, "Korea Ink (12 months guarantee, 1-2x free retouch)"); const lab = s.closest("label") || s;
    await scrollDrawerTo(f, lab); await tap(lab, { after: 1200 });
    const sel = byText(f, "Dipilih (1)") || all("*", f).find((e) => e.children.length === 0 && e.innerText?.trim().startsWith("Dipilih"));
    if (sel) { await scrollDrawerTo(f, sel); await hl(sel.closest("section") || sel.parentElement, 3500); }
  };
  S.s19 = async () => {
    const f = D.drawer();
    const ss = byText(f, "Dibagi dengan Sales")?.closest("label"); if (ss) { await scrollDrawerTo(f, ss); await hl(ss, 2200); }
    const meta = byText(f, "Kirim event Purchase ke Meta")?.closest("label");
    if (meta) { if (meta.querySelector("input").checked) await tap(meta, { after: 500 }); await hl(meta, 2200); }
    D.unhighlight();
    const submit = all("button", f).filter((b) => b.innerText.trim() === "Tambah layanan").pop();
    await tap(submit, { after: 600 });
    const t = await D.waitFor(() => all(".ant-message-notice").pop(), 8000); await D.highlight(t, 1000);
  };
  S.s20 = async () => {
    D.unhighlight(); await closeAll();
    await tap(tabLink("Riwayat"), { after: 800 });
    await D.waitFor(() => kpi("Tour selesai"), 10000);
    for (const [t, ms] of [["Tour selesai", 1400], ["Komisi tour", 1400], ["Layanan upsale", 1400]]) await hl(kpi(t), ms);
    D.unhighlight();
  };
  S.s21 = async () => {
    await tap(tabLink("Tour"), { after: 1000 });
    await D.waitFor(() => segItem("Tour saya"), 10000);
    await tap(segItem("Tour saya"), { after: 900 });
    const s = card("Sari Demo"), p = card("Putri Demo");
    await hl(s, 2800); await hl(s.querySelector(".ant-tag"), 1600);
    await hl(p, 2400); await hl(p.querySelector(".ant-tag"), 1600);
  };
  S.s22 = async () => {
    await hl(segItem("Menunggu"), 2500); await hl(card("Putri Demo"), 3500); await hl(kpi("Komisi"), 3000);
  };
  S.s23 = async () => { await hl(all("header")[0], 3500); D.unhighlight(); await D.move({ x: innerWidth * 0.5, y: innerHeight * 0.5 }, 1500); };
  S.closeAll = closeAll;
  window.S = S; window.MS = MS;
  return "seg master id ready";
})();
