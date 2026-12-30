/* A pop-up for any mark in any chart (Mark, 30 December 2026: "little pop-ups", on every chart). A mark says what it is in data-tell,
   or in an SVG <title>, which is taken over so the browser's own slow tooltip does not show as well. Text only, never HTML.
   "Name | detail" puts the first part in bold. Loaded by pageact.js and year.js; charts with their own pop-up do not use it. */
(function () {
  'use strict';
  if (window.MDsay) return; window.MDsay = 1;
  let box = null, on = null;
  const css = 'position:fixed;z-index:95;max-width:min(320px,calc(100vw - 16px));box-sizing:border-box;background:#0B1A2E;color:#F5F1E8;padding:10px 14px;font:450 15.5px/1.4 "Hanken Grotesk",Arial,sans-serif;pointer-events:none;box-shadow:0 8px 26px rgba(11,26,46,.3)';
  const find = (e) => { for (let n = e; n && n.nodeType === 1 && n.tagName !== 'svg'; n = n.parentNode) {
    if (n.dataset && n.dataset.tell) return n;
    if (n.ownerSVGElement) { const t = [...n.children].find((c) => c.tagName === 'title'); if (t && t.textContent.trim()) { n.dataset.tell = t.textContent.trim(); if (!n.hasAttribute('aria-label')) n.setAttribute('aria-label', n.dataset.tell); t.remove(); return n; } } } return null; };
  const off = () => { if (box) box.hidden = true; on = null; };
  const show = (e) => {
    const n = e.target && e.target.nodeType === 1 ? find(e.target) : null; if (!n) { if (on) off(); return; }
    if (!box) { box = document.createElement('div'); box.className = 'md-say'; box.style.cssText = css; box.setAttribute('role', 'status'); document.body.append(box); }
    if (on !== n) { on = n; const [a, ...b] = n.dataset.tell.split(' | '); box.replaceChildren(); if (b.length) { const s = document.createElement('b'); s.textContent = a; s.style.cssText = 'display:block;font-weight:650'; box.append(s, b.join(' | ')); } else box.textContent = a; box.hidden = false; }
    box.style.left = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, e.clientX + 14)) + 'px';
    const t = e.clientY - box.offsetHeight - 14; box.style.top = (t < 8 ? e.clientY + 18 : t) + 'px';
  };
  addEventListener('pointermove', show, {passive: true}); addEventListener('pointerdown', show, {passive: true}); addEventListener('scroll', off, {passive: true, capture: true});
  document.addEventListener('pointerleave', off);
})();
