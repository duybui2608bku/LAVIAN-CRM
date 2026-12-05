(() => {
  // Helper riêng của LAVIAN CRM (antd) — chạy SAU engine.js.
  const D = window.D;
  if (!D || D.app) return "skip";
  D.app = true;
  const vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const lab = (e) => (e.innerText || e.getAttribute("aria-label") || e.getAttribute("title") || e.getAttribute("placeholder") || "").trim();
  D.drawer = (n = 1) => [...document.querySelectorAll(".ant-drawer-content-wrapper")].filter(vis).slice(-n)[0] || null;
  D.btn = (text, root = document) => {
    const els = [...root.querySelectorAll("button, [role=button], a")].filter(vis);
    return els.find((e) => lab(e) === text) || els.find((e) => lab(e).startsWith(text)) || null;
  };
  D.mustBtn = (text, root) => { const e = D.btn(text, root); if (!e) throw new Error("btn not found: " + text); return e; };
  D.item = (label, root = document) => [...root.querySelectorAll(".ant-form-item")].filter(vis)
    .find((f) => (f.querySelector(".ant-form-item-label")?.innerText || "").trim() === label) || null;
  D.openSelect = async (sel) => {
    const s = sel.classList.contains("ant-select") ? sel : sel.querySelector(".ant-select");
    const target = s.querySelector(".ant-select-selector") || s;
    await D.mousedown(target, { after: 500 });
    return s;
  };
  D.option = (text) => {
    const dd = [...document.querySelectorAll(".ant-select-dropdown")].filter((d) => vis(d) && !d.classList.contains("ant-select-dropdown-hidden")).pop();
    if (!dd) return null;
    const opts = [...dd.querySelectorAll(".ant-select-item-option")].filter(vis);
    return opts.find((o) => (o.getAttribute("title") || o.innerText).trim() === text) || opts.find((o) => o.innerText.includes(text)) || null;
  };
  D.pick = async (sel, text) => {
    await D.openSelect(sel);
    const o = await D.waitFor(() => D.option(text), 5000);
    await D.click(o, { after: 500 });
  };
  D.closeDropdown = () => D.key("Escape");
  D.row = (text) => [...document.querySelectorAll("tr.ant-table-row")].find((r) => r.innerText.includes(text)) || null;
  D.text = (t, root = document, sel = "*") => [...root.querySelectorAll(sel)].filter(vis)
    .filter((e) => e.children.length === 0 || e.tagName === "LABEL").find((e) => e.innerText.trim() === t) || null;
  D.setInput = async (input, text, cps = 10) => { input.focus(); D.clear(input); await D.type(input, text, cps); };
  return "app ready";
})();
