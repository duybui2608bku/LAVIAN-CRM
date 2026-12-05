(() => {
  // Kịch bản quay video Sales (ID) — mỗi cảnh 1 hàm; chạy: await D.seg(id, MS[id], S[id]).
  const D = window.D;
  const MS = {"s00": 16320, "s01": 15100, "s02": 16440, "s03": 16880, "s04": 13300, "s05": 20330, "s06": 9270, "s07": 16710, "s08": 12150, "s09": 16920, "s10": 12150, "s11": 16250, "s12": 18440, "s13": 18200, "s14": 10080, "s15": 13830, "s16": 15920, "s17": 7680, "s18": 13370, "s19": 13660, "s20": 13640, "s21": 15120, "s22": 16160, "s23": 14670, "s24": 11620, "s25": 9700, "s26": 19900, "s27": 12050};
  const vis = (e) => !!e && e.getBoundingClientRect().width > 0;
  const nav = (t) => [...document.querySelectorAll("a[href]")].filter(vis).find((a) => a.innerText.trim() === t);
  const search = () => document.querySelector('input[placeholder^="Search name"]');
  const head = (t) => [...document.querySelectorAll("th")].filter(vis).find((h) => h.innerText.trim().startsWith(t));
  const stat = (t) => [...document.querySelectorAll("div")].filter(vis).find((d) => d.children.length >= 1 && d.innerText.trim().startsWith(t + "\n") && d.getBoundingClientRect().height < 120 && d.getBoundingClientRect().width < 400);
  const modal = () => [...document.querySelectorAll(".ant-modal-container, .ant-modal-content")].filter(vis).pop() || null;
  const aria = (l) => [...document.querySelectorAll(`button[aria-label="${l}"]`)].find(vis);
  const tab = (m, t) => [...m.querySelectorAll("[role=tab]")].filter(vis).find((e) => e.innerText.trim() === t);
  const popover = () => [...document.querySelectorAll(".ant-popover")].filter((p) => vis(p) && !p.classList.contains("ant-popover-hidden")).pop() || null;
  const byText = (root, t) => [...root.querySelectorAll("*")].filter(vis).find((e) => e.children.length === 0 && e.innerText?.trim() === t) || null;
  const sel = (t) => [...document.querySelectorAll(".ant-select")].filter(vis).find((x) => x.innerText.trim() === t || x.querySelector("input")?.getAttribute("aria-label") === t);
  const kpi = (t) => { const l = byText(document, t); let p = l; while (p && p.getBoundingClientRect().height < 50) p = p.parentElement; return p; };
  const svcCheck = (root, name) => { const s = byText(root, name); return s?.closest("label") || s; };
  const openAppt = async (name) => {
    const inp = search();
    if (!D.row(name)) { await D.click(inp, { after: 100 }); D.clear(inp); await D.type(inp, name.split(" ")[0], 9); await D.sleep(900); }
    const row = await D.waitFor(() => D.row(name), 5000);
    D.rowHover(row);
    await D.click(row.querySelector('button[aria-label="Open appointment details"]'), { after: 1300 });
    D.rowHover(null);
    return D.drawer();
  };
  const closeAll = async () => { for (let i = 0; i < 3; i++) { const dr = D.drawer(); if (!dr) break; const c = D.btn("Cancel", dr) || dr.querySelector(".ant-drawer-close"); c.click(); await D.sleep(600); } };
  const S = {};
  S.s00 = async () => { await D.move({ x: innerWidth * 0.45, y: innerHeight * 0.4 }, 1500); await D.highlight(D.q("h1, h2", "Sales Management") || document.querySelector("h1"), 3000); D.unhighlight(); await D.move({ x: innerWidth * 0.55, y: innerHeight * 0.55 }, 2500); };
  S.s01 = async () => {
    await D.sleep(500);
    for (const [t, ms] of [["Sales Management", 3500], ["Treatment cards", 2500], ["History", 3200], ["Documents", 3000]]) { const a = nav(t); await D.move(a, 600); await D.highlight(a, ms); }
  };
  S.s02 = async () => {
    const bell = aria("Notifications"); await D.move(bell); await D.highlight(bell, 6500, 8);
    const acc = aria("Account"); await D.move(acc); await D.highlight(acc, 6000, 8);
  };
  S.s03 = async () => {
    const first = stat("Total customers"), last = stat("Outstanding");
    const r1 = first.getBoundingClientRect(), r2 = last.getBoundingClientRect();
    await D.move(first); await D.highlight({ getBoundingClientRect: () => ({ left: r1.left, top: r1.top, width: r2.right - r1.left, height: r1.height }) }, 2500);
    for (const t of ["Total customers", "Arrived", "Cancelled / Rescheduled", "Not arrived", "Service value", "Total collected", "Outstanding"]) { const c = stat(t); await D.move(c, 450); await D.highlight(c, 1200); }
  };
  S.s04 = async () => {
    await D.click(D.mustBtn("Today"), { after: 1500 });
    await D.highlight(D.mustBtn("Today"), 1500);
    const inp = search(); await D.move(inp); await D.highlight(inp, 2000);
    const st = document.querySelector('.ant-select [aria-label="Status"]')?.closest(".ant-select") || D.q(".ant-select", "All statuses"); await D.move(st); await D.highlight(st, 2000);
    const g = D.mustBtn("Group by booking confirmation"); await D.move(g); await D.highlight(g, 2000);
  };
  S.s05 = async () => {
    for (const [t, ms] of [["Booking confirmation", 3500], ["Status", 3000], ["Treatment card", 4500], ["Finance", 5000]]) {
      const h = head(t); const r = h.getBoundingClientRect(); await D.move(h);
      await D.highlight({ getBoundingClientRect: () => ({ left: r.left, top: r.top, width: r.width, height: Math.min(innerHeight - r.top - 20, 420) }) }, ms);
    }
  };
  S.s06 = async () => { const dr = await openAppt("Putri Demo"); await D.highlight(dr.querySelector(".ant-drawer-header") || dr, 2500); };
  S.s07 = async () => {
    const dr = D.drawer();
    await D.pick(D.item("Status", dr), "Arrived"); await D.sleep(600);
    await D.pick(D.item("Sales", dr), "Demo Sales"); await D.sleep(700);
    await D.highlight(D.item("Sales", dr), 2500);
    await D.click(D.mustBtn("Save changes", dr), { after: 1800 });
    const row = D.row("Putri Demo"); if (row) { const s = [...row.querySelectorAll("td")][5]; await D.move(s); await D.highlight(s, 3000); }
  };
  S.s08 = async () => {
    const bell = aria("Notifications"); await D.click(bell, { after: 1400 });
    const p = [...document.querySelectorAll(".ant-popover, .ant-dropdown")].filter((x) => vis(x) && !/hidden/.test(x.className)).pop();
    if (p) await D.highlight(p, 5500);
    D.unhighlight(); await D.click(bell, { after: 500 });
    if ([...document.querySelectorAll(".ant-popover")].some((x) => vis(x) && !/hidden/.test(x.className))) D.key("Escape");
  };
  S.s09 = async () => {
    const row = D.row("Putri Demo"); D.rowHover(row);
    await D.click(row.querySelector('button[aria-label="Open 360° customer profile"]'), { after: 2200 }); D.rowHover(null);
    const m = modal();
    await D.highlight(m, 2500); D.unhighlight();
    await D.click(tab(m, "Overview"), { after: 1500 });
    await D.click(tab(m, "History & notes"), { after: 1800 });
    await D.highlight(m.querySelector(".ant-tabs-content-holder") || m, 4000); D.unhighlight();
    await D.click(tab(m, "Overview"), { after: 1200 });
    await D.click(m.parentElement.querySelector(".ant-modal-close") || D.btn("Close", m), { after: 600 });
  };
  S.s10 = async () => {
    const dr = await openAppt("Putri Demo");
    const b = D.mustBtn("Sell treatment card", dr); await D.move(b); await D.highlight(b, 1500); D.unhighlight();
    await D.click(b, { after: 1800 });
    await D.highlight(D.drawer(), 2500);
  };
  S.s11 = async () => {
    const f = D.drawer();
    await D.click(svcCheck(f, "Natural Soft Brow (best seller)"), { after: 1200 });
    const plus = f.querySelector('[aria-label="Increase Value"]');
    if (plus) { await D.mousedown(plus, { after: 700 }); }
    const price = f.querySelector('input[aria-label="Sale price (IDR)"]');
    if (price) { await D.click(price, { after: 200 }); D.clear(price); await D.type(price, "15000000", 9); await D.sleep(600); }
    const lips = byText(f, "BIBIR") || byText(f, "Bibir"); if (lips) { await D.move(lips); await D.highlight(lips.parentElement, 2500); }
  };
  S.s12 = async () => {
    const f = D.drawer();
    const v = f.querySelector('input[aria-label="Voucher"]'); await D.type(v, "LVDEMO01", 8); await D.sleep(300);
    await D.click(D.mustBtn("Apply", f), { after: 2200 });
    const dl = f.querySelector("dl"); await D.move(dl); await D.highlight(dl, 6000);
  };
  S.s13 = async () => {
    const f = D.drawer();
    const meta = byText(f, "Send Purchase event to Meta").closest("label");
    const box = meta.querySelector("input");
    if (box.checked) await D.click(meta, { after: 800 });
    await D.move(meta); await D.highlight(meta, 5000); D.unhighlight();
    const pj = byText(f, "Planned journey"); const sec = pj?.closest("section, div.rounded-lg, div") || pj;
    if (pj) { pj.scrollIntoView({ block: "center", behavior: "smooth" }); await D.sleep(600); await D.move(pj); await D.highlight(sec.parentElement || sec, 6000); }
  };
  S.s14 = async () => {
    const f = D.drawer();
    await D.click(D.mustBtn("Create card", f), { after: 3000 });
    const dr = D.drawer(); const code = [...dr.querySelectorAll("span.font-semibold")].find((s) => /^[A-Z]+\d+$/.test(s.innerText.trim()));
    if (code) { await D.move(code); await D.highlight(code.closest(".flex.flex-col") || code, 4000); }
  };
  S.s15 = async () => {
    const dr = D.drawer();
    const amt = [...dr.querySelectorAll("input")].find((i) => i.placeholder === "Rp"); amt.scrollIntoView({ block: "center" }); await D.sleep(300);
    await D.type(amt, "5000000", 9); await D.sleep(500);
    const bank = byText(dr, "Bank transfer"); await D.click(bank.closest("label") || bank, { after: 600 });
    const note = [...dr.querySelectorAll("input")].find((i) => i.placeholder === "Note"); if (note) await D.type(note, "DP sesi 1", 10);
    const ph = D.btn("Add photo", dr); if (ph) { await D.move(ph); await D.highlight(ph, 2500); }
  };
  S.s16 = async () => {
    const dr = D.drawer();
    await D.click(D.mustBtn("Take payment", dr), { after: 2500 });
    const due = byText(dr, "Balance due"); if (due) { await D.move(due); await D.highlight(due.parentElement?.parentElement || due, 3500); }
  };
  S.s17 = async () => { const b = D.mustBtn("Print card (PDF)", D.drawer()); await D.move(b); await D.highlight(b, 4500); };
  S.s18 = async () => {
    const dr = D.drawer(); const b = [...dr.querySelectorAll("button")].find((x) => x.innerText.trim().startsWith("View details"));
    await D.click(b, { after: 1200 });
    const ol = dr.querySelector("ol"); if (ol) { ol.scrollIntoView({ block: "center", behavior: "smooth" }); await D.sleep(600); await D.move(ol); await D.highlight(ol, 6000); }
  };
  S.s19 = async () => {
    const dr = D.drawer(); await D.click(D.mustBtn("New tour", dr), { after: 1400 });
    const m = modal();
    const cb = m.querySelector(".ant-checkbox-input"); if (cb && !cb.checked) await D.click(cb.closest("label") || cb, { after: 800 });
    await D.highlight(m, 3500); D.unhighlight();
    const ok = [...m.querySelectorAll("button")].find((b) => b.innerText.trim() === "New tour"); await D.move(ok); await D.highlight(ok, 2000);
    await D.click(D.mustBtn("Back", m), { after: 700 });
  };
  S.s20 = async () => {
    const dr = D.drawer(); dr.querySelector(".ant-drawer-body").scrollTo({ top: 0, behavior: "smooth" }); await D.sleep(500);
    await D.pick(D.item("Master", dr), "Lieu KTV"); await D.sleep(400);
    await D.pick(D.item("Status", dr), "In progress"); await D.sleep(1200);
    await D.pick(D.item("Status", dr), "Done"); await D.sleep(600);
    await D.highlight(D.item("Status", dr), 1500);
    await D.click(D.mustBtn("Save changes", dr), { after: 1500 });
  };
  S.s21 = async () => {
    const dr = await openAppt("Putri Demo");
    const chip = D.btn("Consultation", dr) || byText(dr, "Consultation"); chip.scrollIntoView({ block: "center" }); await D.click(chip, { after: 500 });
    const ta = dr.querySelector('textarea[placeholder^="Write the note"]');
    await D.type(ta, "Beli Natural Soft Brow 2 sesi, DP 5 jt transfer. Takut sakit — jelaskan anestesi.", 14);
    await D.click(D.mustBtn("Add note", dr), { after: 1500 });
  };
  S.s22 = async () => {
    await closeAll();
    const cf = D.btn("Clear filters"); if (cf) await D.click(cf, { after: 900 });
    const dr = await openAppt("Sari Demo");
    await D.click(D.mustBtn("Add service", dr), { after: 1500 });
    const f = D.drawer();
    await D.click(svcCheck(f, "Stem Cell Serum (eyebrow recovery serum)"), { after: 1000 });
    const meta = byText(f, "Send Purchase event to Meta")?.closest("label"); if (meta && meta.querySelector("input").checked) await D.click(meta, { after: 500 });
    const dl = f.querySelector("dl"); await D.move(dl); await D.highlight(dl, 3500); D.unhighlight();
    const sub = [...f.querySelectorAll(".ant-drawer-footer button")].find((b) => b.innerText.trim() === "Add service");
    await D.click(sub, { after: 2200 });
  };
  S.s23 = async () => {
    const dr = D.drawer();
    const cell = dr.querySelector('[title="Double-click to edit sessions"]'); await D.move(cell); await D.highlight(cell, 1200);
    cell.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); await D.sleep(2000); D.key("Escape"); await D.sleep(300); D.unhighlight();
    const r = D.mustBtn("Request refund", dr); r.scrollIntoView({ block: "center" }); await D.sleep(300);
    await D.click(r, { after: 1200 });
    const p = popover(); if (p) await D.highlight(p, 4000);
    D.key("Escape"); document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); await D.sleep(400);
  };
  S.s24 = async () => {
    await closeAll();
    await D.click(nav("Treatment cards"), { after: 1500 });
    const st = await D.waitFor(() => location.pathname === "/cards" && sel("All statuses"), 8000); await D.pick(st, "Balance due"); await D.sleep(600);
    const cr = await D.waitFor(() => sel("All creators"), 5000); await D.pick(cr, "Demo Sales"); await D.sleep(800);
    const t = document.querySelector(".ant-table"); if (t) await D.highlight(t, 2000);
  };
  S.s25 = async () => {
    await D.click(nav("History"), { after: 1500 });
    const k = await D.waitFor(() => location.pathname === "/upsells" && kpi("Upsold services"), 8000).catch(() => null);
    if (k) { await D.move(k); await D.highlight(k.parentElement, 3500); }
  };
  S.s26 = async () => {
    await D.click(nav("Sales Management"), { after: 2200 });
    await D.click(await D.waitFor(() => D.btn("Today"), 10000), { after: 1500 });
    const row = await D.waitFor(() => D.row("Putri Demo"), 5000).catch(() => null); if (row) { await D.move(row); await D.highlight(row, 5000); }
    await D.move({ x: innerWidth * 0.5, y: innerHeight * 0.3 }, 1500);
  };
  S.s27 = async () => { await D.move({ x: innerWidth * 0.6, y: innerHeight * 0.6 }, 3000); };
  window.S = S; window.MS = MS;
  return "segments ready";
})();
