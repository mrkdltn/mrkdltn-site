/* Curriculum Explorer: pieces shared by the GCSE and Threads pages (the main page keeps its own copies).
   window.CC: formatting, SVG helpers, tooltips, a list of statements that opens under a chart, and the
   Print and Save as slide tools on every card (1920 x 1080 PNG, as the Ofsted Explorer's slides). */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const n0 = (x) => Number(x || 0).toLocaleString('en-GB');
  const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '–';
  const words = (n) => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'][n] || n0(n);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const lc = (s) => /^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);     // keeps AI, GCSE
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const svg = (host, w, h) => { host.innerHTML = ''; const s = el('svg', {width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: 'img'}, host); nameChart(host, s); return s; };
  const text = (p, x, y, t, a) => { const e = el('text', Object.assign({x, y}, a || {}), p); e.textContent = t; return e; };
  const width = (host) => Math.max(280, host.clientWidth || host.parentNode.clientWidth || 600);
  const BL = {kept: 'Carried over', reworked: 'Reworked', related: 'Related only', new: 'New', gone: 'Not in the GCSE content'};
  const COL = {kept: '#0B1A2E', reworked: '#55627A', related: '#B9C1CE', new: '#C9A24B', gone: '#F1ECE0', cur: '#8A96A8', dr: '#0B1A2E'};
  const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

  /* accessibility: a colour pair that reaches 4.5:1 (mid shades are nudged darker or lighter), and charts named by their section heading */
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const readable = (bg) => { const ink = '#0B1A2E', dark = ratio(ink, bg) >= ratio('#ffffff', bg), fg = dark ? ink : '#ffffff'; let b = bg; for (let i = 0; i < 30 && ratio(fg, b) < 4.6; i++) b = mix(b, dark ? '#ffffff' : ink, 0.06); return {bg: b, fg}; };
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html.replace(/<br\s*\/?>/g, '. '); return d.textContent.replace(/\s+/g, ' ').trim(); };
  const nameChart = (host, s) => { const sec = host.closest('section'), h = sec && sec.querySelector('h2, h3'); if (h) { h.id = h.id || 'cc-h-' + Math.random().toString(36).slice(2, 8); s.setAttribute('aria-labelledby', h.id); } else s.setAttribute('aria-label', 'Chart'); };

  /* tooltip */
  let tip = null;
  function tipEl() { if (!tip) { tip = document.createElement('div'); tip.className = 'cc-tip'; tip.hidden = true; tip.setAttribute('role', 'status'); document.body.appendChild(tip); } return tip; }
  function tipMove(e) {
    const t = tipEl(), x = e.touches ? e.touches[0].clientX : e.clientX, y = e.touches ? e.touches[0].clientY : e.clientY;
    t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, x + 14)) + 'px';
    t.style.top = (y + t.offsetHeight + 24 > innerHeight ? y - t.offsetHeight - 12 : y + 16) + 'px';
  }
  const tipOff = () => { tipEl().hidden = true; };
  function tipped(node, html, pick) {
    node.style.cursor = pick ? 'pointer' : 'default';
    if (pick) {
      node.setAttribute('tabindex', '0'); node.setAttribute('role', 'button'); node.setAttribute('aria-label', plain(html) + '. Lists the statements');
      queueMicrotask(() => { if (node.ownerSVGElement) node.ownerSVGElement.setAttribute('role', 'group'); });
      node.addEventListener('click', (e) => { e.stopPropagation(); tipOff(); pick(); });
      node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      html += '<br><i>Select to list the statements</i>';
    }
    node.addEventListener('mouseenter', (e) => { const t = tipEl(); t.innerHTML = html; t.hidden = false; tipMove(e); });
    node.addEventListener('mousemove', tipMove);
    node.addEventListener('mouseleave', tipOff);
  }
  document.addEventListener('touchstart', (e) => { if (!e.target.closest('svg')) tipOff(); }, {passive: true});

  /* a list of statements under a chart; render(row) returns one item's inner HTML */
  function drill(hostId, title, rows, render) {
    if (!hostId) { document.querySelectorAll('.cc-drill').forEach((x) => x.remove()); return; }
    const host = $(hostId), sec = host.closest('section');
    sec.querySelectorAll('.cc-drill').forEach((x) => x.remove());
    const box = document.createElement('div'); box.className = 'cc-drill'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', title);
    let lim = 40;
    const draw = () => {
      box.innerHTML = `<div class="cc-dhead"><p><b>${esc(title)}</b> · ${n0(rows.length)} statement${rows.length === 1 ? '' : 's'}</p><button type="button" class="cc-btn cc-close">Close</button></div>`
        + (rows.length ? `<ol class="cc-dl">${rows.slice(0, lim).map((r) => `<li>${render(r)}</li>`).join('')}</ol>` : '<p class="cc-empty">No statements.</p>')
        + (rows.length > lim ? `<button type="button" class="cc-btn cc-dmore">Show all ${n0(rows.length)}</button>` : '');
      box.querySelector('.cc-close').addEventListener('click', () => box.remove());
      const m = box.querySelector('.cc-dmore'); if (m) m.addEventListener('click', () => { lim = rows.length; draw(); });
    };
    draw();
    window.CCbars.foot(host).after(box);
    if (box.getBoundingClientRect().top > innerHeight - 80) box.scrollIntoView({behavior: 'smooth', block: 'nearest'});
  }

  /* sections menu that travels with the reader */
  function sectionsNav(list, consult, closes) {
    const host = $('cc-tabs'), navH = () => $('cl-bar').parentNode.offsetHeight || 48;
    const jump = (k) => { const s = document.querySelector(`main section[data-tab="${k}"]`); if (s) scrollTo({top: s.getBoundingClientRect().top + scrollY - navH() - 8, behavior: 'smooth'}); };
    list.forEach(([k, label]) => { const a = document.createElement('a'); a.href = '#' + k; a.dataset.k = k; a.textContent = label; a.addEventListener('click', (e) => { e.preventDefault(); jump(k); }); host.appendChild(a); });
    try { const at = new URLSearchParams(sessionStorage.getItem('cc-at') || ''); document.querySelectorAll('#cl-bar a[data-v]').forEach((a) => { const q = new URLSearchParams(at); if (a.dataset.v === 'overview') q.delete('tab'); else q.set('tab', a.dataset.v); a.href = '/curriculum/' + (q.toString() ? '?' + q : ''); }); } catch (e) { /* private window */ }
    const on = document.querySelector('#cl-bar [aria-current]'), bar = $('cl-bar'); if (on) bar.scrollLeft += on.getBoundingClientRect().left - bar.getBoundingClientRect().left - 16;
    let tick = null;
    addEventListener('scroll', () => { if (tick) return; tick = requestAnimationFrame(() => {
      tick = null; let cur = list[0][0];
      document.querySelectorAll('main section[data-tab]').forEach((s) => { if (!s.hidden && s.getBoundingClientRect().top - navH() - 40 <= 0) cur = s.dataset.tab; });
      host.querySelectorAll('a[data-k]').forEach((a) => a.classList.toggle('on', a.dataset.k === cur));
    }); }, {passive: true});
    return jump;
  }

  /* Print one card, or save it as a slide */
  const SERIF = '"Hanken Display",Arial,sans-serif', SANS = '"Hanken Grotesk", "Helvetica Neue", Arial, sans-serif';
  function tools(label, sources, file) {
    document.querySelectorAll('main section.ax-card:not(#feedback)').forEach((sec) => {
      if (sec.querySelector(':scope > .cc-tools') || sec.classList.contains('cc-method')) return;
      const t = document.createElement('div'); t.className = 'cc-tools noprint';
      t.innerHTML = '<button type="button" class="btn use" aria-label="Use this card: PowerPoint, picture, link or print">Use this</button>';
      t.addEventListener('click', async (e) => { const b = e.target.closest('button'); if (!b || !window.Look || b.disabled) return; b.disabled = true; b.textContent = 'Opening'; const h = sec.querySelector('h2'), q = document.createElement('button'); try { await Look.use({title: (h && h.textContent || document.title).trim(), source: 'DfE draft national curriculum of 30 November 2026 and the current programmes of study. Matching by Curriculum Explorer', name: (h && h.textContent || 'card').trim().slice(0, 60), table: null, png: () => slide(sec, q, label(), sources, file(sec)), print: () => printOne(sec)}); } finally { b.disabled = false; b.textContent = 'Use this'; } });
      if (sec.querySelector('.md-use')) return;          // its chart's own Use this holds the same choices, Print included
      t.className = 'cc-tools lk noprint'; sec.prepend(t);
    });
  }
  window.CCprint = printOne;
  function printOne(sec) {
    document.body.classList.add('cc-print-one'); sec.classList.add('cc-print-target');
    const done = () => { document.body.classList.remove('cc-print-one'); sec.classList.remove('cc-print-target'); };
    addEventListener('afterprint', done, {once: true}); print(); setTimeout(done, 1500);
  }
  function svgImage(svgEl) {
    const clone = svgEl.cloneNode(true), src = svgEl.querySelectorAll('text'), dst = clone.querySelectorAll('text');
    src.forEach((t, i) => { const cs = getComputedStyle(t); ['fill', 'font-size', 'font-weight'].forEach((k) => dst[i].setAttribute(k, cs.getPropertyValue(k))); dst[i].setAttribute('font-family', SANS); });
    clone.setAttribute('xmlns', NS);
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone)); });
  }
  async function slide(sec, btn, label, sources, file) {
    const W = 1920, H = 1080, M = 96, C = {ground: '#0B1A2E', ink: '#F5F1E8', muted: '#A8B5C8', brass: '#C9A24B', text: '#0B1A2E', sub: '#55627A'};
    btn.disabled = true; const old = btn.textContent; btn.textContent = 'Drawing…';
    const back = window.CCbars.stage(sec), own = window.CCbars.chrome(sec);
    try {
      if (document.fonts) await Promise.all([`400 60px ${SERIF}`, `400 24px ${SANS}`, `600 24px ${SANS}`].map((f) => document.fonts.load(f).catch(() => null)));
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
      const font = (sz, w, fam) => { x.font = `${w || 400} ${sz}px ${fam || SANS}`; };
      const txt = (t, a, b, o) => { o = o || {}; font(o.size || 24, o.w, o.fam); x.fillStyle = o.fill || C.ink; x.textBaseline = 'top'; x.textAlign = o.align || 'left'; x.fillText(t, a, b); };
      const wrap = (t, sz, w, fam, max) => { font(sz, w, fam); const out = []; let cur = ''; String(t).split(/\s+/).forEach((wd) => { const tr = cur ? cur + ' ' + wd : wd; if (x.measureText(tr).width <= max || !cur) cur = tr; else { out.push(cur); cur = wd; } }); if (cur) out.push(cur); return out; };
      x.fillStyle = C.ground; x.fillRect(0, 0, W, H);
      txt(label.toUpperCase(), M, 56, {size: 22, w: 600, fill: C.brass});
      txt('mrkdltn.com/curriculum', W - M, 56, {size: 22, fill: C.muted, align: 'right'});
      const h2 = (sec.querySelector('h2') || {}).textContent || '';
      let sz = 60, lines = wrap(h2, sz, 400, SERIF, W - 2 * M);
      while (lines.length > 2 && sz > 40) { sz -= 4; lines = wrap(h2, sz, 400, SERIF, W - 2 * M); }
      lines.slice(0, 2).forEach((l, i) => txt(l, M, 100 + i * (sz + 10), {size: sz, fam: SERIF}));
      const top = 100 + Math.min(2, lines.length) * (sz + 10) + 30, bot = H - 110;
      x.fillStyle = '#fff'; x.fillRect(M, top, W - 2 * M, bot - top);
      const pad = 40, bx = M + pad, by = top + pad, bw = W - 2 * M - 2 * pad, bh = bot - top - 2 * pad;
      const svgs = [...sec.querySelectorAll('.cc-chart svg')].filter((v) => v.getBoundingClientRect().width > 0);
      const kpis = sec.querySelector('.ax-kpis');
      if (svgs.length) {
        const ims = await Promise.all(svgs.map(svgImage)), gap = 40, each = (bw - gap * (ims.length - 1)) / ims.length;
        ims.forEach((im, i) => { const k = Math.min(each / im.width, bh / im.height, 2.2); x.drawImage(im, bx + i * (each + gap), by, im.width * k, im.height * k); });
      } else if (kpis) {
        const tiles = [...kpis.querySelectorAll('.ax-kpi')], tw = (bw - 24 * (tiles.length - 1)) / tiles.length;
        tiles.forEach((t, i) => {
          const tx = bx + i * (tw + 24); x.fillStyle = '#F6F3EC'; x.fillRect(tx, by, tw, 240);
          txt(t.querySelector('.k').textContent, tx + 20, by + 20, {size: 22, fill: C.sub});
          txt(t.querySelector('.v').textContent, tx + 20, by + 64, {size: 70, fam: SERIF, fill: C.text});
          wrap(t.querySelector('.d').textContent, 20, 400, SANS, tw - 40).slice(0, 2).forEach((l, j) => txt(l, tx + 20, by + 170 + j * 26, {size: 20, fill: C.sub}));
        });
        const read = sec.querySelector('.ax-reading');
        if (read) wrap(read.textContent, 26, 400, SANS, bw).slice(0, 6).forEach((l, j) => txt(l, bx, by + 290 + j * 38, {size: 26, fill: C.text}));
      } else {
        let yy = by;
        sec.innerText.replace(h2, '').split('\n').map((t) => t.trim()).filter((t) => t && !own.has(t))
          .forEach((t) => wrap(t, 24, 400, SANS, bw).forEach((l) => { if (yy <= by + bh - 30) txt(l, bx, yy, {size: 24, fill: C.text}); yy += 32; }));
      }
      sources.forEach((l, i) => txt(l, M, H - 86 + i * 28, {size: 18, fill: C.muted}));
      const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
      const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = file + '.png'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) { alert('The slide could not be drawn in this browser.'); } finally { back(); }
    btn.disabled = false; btn.textContent = old;
  }
  async function getJSON(u) { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }

  // the parts that move as a page sets itself up appear together once it is drawn (curriculum.css, 11 December 2026)
  const ready = () => setTimeout(() => document.documentElement.classList.add('cc-ready'), 120);

  window.CC = {ready, $, esc, n0, pct, words, cap, lc, el, svg, text, width, BL, COL, mix, readable, tipped, drill, sectionsNav, tools, getJSON};
})();
