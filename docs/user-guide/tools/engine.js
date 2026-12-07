(() => {
  if (window.D) return "already";
  const D = {};
  D.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
  // q(selector, text?) — first visible element; text = exact-ish match on innerText (or aria-label/placeholder)
  D.q = (sel, text, root = document) => {
    const els = [...root.querySelectorAll(sel)].filter(vis);
    if (text == null) return els[0] || null;
    const lab = (e) => (e.innerText || e.getAttribute("aria-label") || e.getAttribute("placeholder") || e.getAttribute("title") || "").trim();
    return els.find((e) => lab(e) === text) || els.find((e) => lab(e).startsWith(text)) || els.find((e) => lab(e).includes(text)) || null;
  };
  D.must = (sel, text, root) => { const e = D.q(sel, text, root); if (!e) throw new Error("not found: " + sel + " / " + text); return e; };
  D.waitFor = async (fn, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await D.sleep(100); } throw new Error("timeout waitFor " + fn); };

  // ---- styles: cursor, ripple, highlight, forced row hover, hide dev overlay ----
  const st = document.createElement("style");
  st.id = "__demo_style";
  st.textContent = `
    nextjs-portal{display:none!important}
    #__cur{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483646;pointer-events:none;
      transition:transform var(--d,700ms) cubic-bezier(.45,.05,.25,1);will-change:transform;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
    .__rip{position:fixed;z-index:2147483645;pointer-events:none;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;
      border:3px solid #684fd4;background:rgba(104,79,212,.18);animation:__rip .55s ease-out forwards}
    @keyframes __rip{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}
    .__hl{position:fixed;z-index:2147483644;pointer-events:none;border:3px solid #ff9f1a;border-radius:8px;
      box-shadow:0 0 0 4px rgba(255,159,26,.25);transition:all .35s ease;opacity:0}
    .demo-hover .group-hover\\:opacity-100{opacity:1!important}
    .demo-hover>td{background:#f6f4fe!important}
    #__flash{position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:none}
  `;
  document.head.appendChild(st);
  const cur = document.createElement("div");
  cur.id = "__cur";
  cur.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 11.5-6.6.9 3.9 7.4-3 1.5-3.9-7.5L4 20.5z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  document.body.appendChild(cur);
  const fl = document.createElement("div"); fl.id = "__flash"; document.body.appendChild(fl);
  const hl = document.createElement("div"); hl.className = "__hl"; document.body.appendChild(hl);
  D.pos = { x: innerWidth * 0.55, y: innerHeight * 0.5 };
  cur.style.transform = `translate(${D.pos.x}px,${D.pos.y}px)`;

  const center = (t) => {
    if (t && t.x != null) return t;
    const r = t.getBoundingClientRect();
    return { x: r.left + Math.min(r.width / 2, 60), y: r.top + r.height / 2 };
  };
  D.move = async (t, ms = 650) => {
    if (t && !t.x && t.scrollIntoView) { const r = t.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 20) { t.scrollIntoView({ block: "center", behavior: "smooth" }); await D.sleep(500); } }
    const p = center(t);
    cur.style.setProperty("--d", ms + "ms");
    cur.style.transform = `translate(${p.x}px,${p.y}px)`;
    D.pos = p;
    if (t && !t.x) { const o = { bubbles: true, clientX: p.x, clientY: p.y }; t.dispatchEvent(new PointerEvent("pointerover", o)); t.dispatchEvent(new MouseEvent("mouseover", o)); t.dispatchEvent(new PointerEvent("pointerenter", o)); t.dispatchEvent(new MouseEvent("mouseenter", o)); t.dispatchEvent(new PointerEvent("pointermove", o)); t.dispatchEvent(new MouseEvent("mousemove", o)); }
    await D.sleep(ms + 60);
  };
  D.ripple = () => { const r = document.createElement("div"); r.className = "__rip"; r.style.left = D.pos.x + "px"; r.style.top = D.pos.y + "px"; document.body.appendChild(r); setTimeout(() => r.remove(), 700); };
  // click: move, ripple, full pointer/mouse sequence (works for antd Select/Dropdown/Buttons/Links)
  D.click = async (t, { ms = 650, after = 450, events = "full" } = {}) => {
    await D.move(t, ms);
    D.ripple();
    const p = D.pos, o = { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 0, view: window };
    if (events === "full") {
      t.dispatchEvent(new PointerEvent("pointerdown", { ...o, pointerType: "mouse", isPrimary: true }));
      t.dispatchEvent(new MouseEvent("mousedown", o));
      t.focus?.();
      t.dispatchEvent(new PointerEvent("pointerup", { ...o, pointerType: "mouse", isPrimary: true }));
      t.dispatchEvent(new MouseEvent("mouseup", o));
    }
    t.click();
    await D.sleep(after);
  };
  D.mousedown = async (t, { ms = 650, after = 450 } = {}) => {
    await D.move(t, ms); D.ripple();
    const p = D.pos, o = { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 0, view: window };
    t.dispatchEvent(new MouseEvent("mousedown", o)); t.dispatchEvent(new MouseEvent("mouseup", o));
    await D.sleep(after);
  };
  D.type = async (input, text, cps = 9) => {
    await D.click(input, { after: 150 });
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value").set;
    for (const ch of text) { setter.call(input, input.value + ch); input.dispatchEvent(new Event("input", { bubbles: true })); await D.sleep(1000 / cps); }
  };
  D.clear = (input) => { const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value").set; setter.call(input, ""); input.dispatchEvent(new Event("input", { bubbles: true })); };
  D.key = (key, target = document.activeElement || document.body) => {
    for (const type of ["keydown", "keyup"]) target.dispatchEvent(new KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true }));
  };
  D.highlight = async (t, ms = 1200, pad = 6) => {
    const r = t.getBoundingClientRect();
    Object.assign(hl.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px", opacity: 1 });
    await D.sleep(ms);
  };
  D.unhighlight = () => { hl.style.opacity = 0; };
  D.rowHover = (row, on = true) => { document.querySelectorAll(".demo-hover").forEach((e) => e.classList.remove("demo-hover")); if (on && row) row.classList.add("demo-hover"); };
  D.scrollBy = async (y, ms = 900, el = document.scrollingElement) => { el.scrollBy({ top: y, behavior: "smooth" }); await D.sleep(ms); };
  D.flash = async (color, ms = 420) => { fl.style.background = color; fl.style.display = "block"; await D.sleep(ms); fl.style.display = "none"; await D.sleep(80); };
  D.log = JSON.parse(sessionStorage.__demoLog || "[]");
  // seg: magenta flash → run steps → pad to min duration → cyan flash. Returns elapsed.
  D.seg = async (id, minMs, fn) => {
    await D.flash("rgb(255,0,255)");
    const t0 = performance.now();
    let err = null;
    try { await fn(D); } catch (e) { err = String(e && e.message || e); }
    const el = performance.now() - t0;
    if (el < minMs) await D.sleep(minMs - el);
    const total = Math.round(performance.now() - t0);
    await D.flash("rgb(0,255,255)");
    D.unhighlight();
    D.log.push({ id, total, err }); sessionStorage.__demoLog = JSON.stringify(D.log);
    return { id, total, ran: Math.round(el), err };
  };
  window.D = D;
  return "engine ready";
})();
