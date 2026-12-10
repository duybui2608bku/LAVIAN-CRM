(() => {
  // Che dữ liệu khách thật khi quay: ẩn thẻ tour / thông báo không phải khách "Demo", sửa số đếm tab Menunggu.
  if (window.__mask) return "mask on";
  window.__mask = true;
  const run = () => {
    for (const c of document.querySelectorAll(".surface")) {
      const t = c.innerText || "";
      const isTour = /Ambil tour|Lihat kartu|Detail tour/.test(t);
      if (isTour && !t.includes("Demo") && c.getBoundingClientRect().height < 400) c.style.display = "none";
    }
    for (const li of document.querySelectorAll(".ant-popover li, .ant-popover .ant-list-item, .ant-popover a[href], .ant-drawer li, .ant-dropdown li")) {
      const t = li.innerText || "";
      if (t.trim() && /tour|Tour|pelanggan|·/.test(t) && !t.includes("Demo")) li.style.display = "none";
    }
    const seg = [...document.querySelectorAll("label.ant-segmented-item")].find((e) => /^Menunggu \(\d+\)/.test(e.innerText.trim()));
    if (seg) {
      const n = [...document.querySelectorAll(".surface")].filter((c) => c.style.display !== "none" && /Ambil tour/.test(c.innerText) && c.innerText.includes("Demo")).length;
      if (n) window.__n = n; const k = window.__n;
      const w = document.createTreeWalker(seg, NodeFilter.SHOW_TEXT);
      for (let x = w.nextNode(); x; x = w.nextNode()) if (/\(\d+\)/.test(x.nodeValue) && k) { const v = x.nodeValue.replace(/\(\d+\)/, `(${k})`); if (v !== x.nodeValue) x.nodeValue = v; }
    }
  };
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true, characterData: true });
  run();
  return "mask ready";
})();
