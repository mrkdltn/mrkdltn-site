/* Places Explorer: what the school and area pages share (window.PL). Ink and slate only; nothing animates. */
(function () {
  const INK = '#0B1A2E', MUTED = '#55627A', SLATE = '#8A94A6', PALE = '#C9D0DB', GRID = '#EEF1F5', BRASS = '#C9A24B';
  const $ = (id) => document.getElementById(id);
  const fmt = (v) => (v == null ? '–' : Number(v).toLocaleString('en-GB'));
  const pc = (a, b) => (a == null || !b ? null : Math.round(100 * a / b));
  const ay = (y) => y + '/' + String((y + 1) % 100).padStart(2, '0');
  const plural = (n, one, many) => fmt(n) + ' ' + (n === 1 ? one : (many || one + 's'));
  const date = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
  const width = (el) => Math.max(280, Math.floor(el.getBoundingClientRect().width));
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const local = /^(localhost|127\.)/.test(location.hostname);
  const href = (u) => (local ? '/places/school/?urn=' + u : '/places/school/' + u + '/');
  const ahref = (k, id, ph) => (k === 'e' ? '/places/england/' : '/places/area/?k=' + k + '&id=' + encodeURIComponent(id)) + (ph ? (k === 'e' ? '?' : '&') + 'ph=' + ph : '');
  const cap1 = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const lastOf = (a) => (a && a.length ? a[a.length - 1] : null);

  const tip = $('ax-tip');
  const showTip = (ev, html) => { tip.innerHTML = html; tip.hidden = false; const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(ev.clientX + 12, innerWidth - r.width - 8)) + 'px';
    tip.style.top = (ev.clientY + 16 + r.height > innerHeight ? Math.max(8, ev.clientY - r.height - 12) : ev.clientY + 16) + 'px'; };
  const hideTip = () => { tip.hidden = true; };
  document.addEventListener('click', hideTip); addEventListener('scroll', hideTip, {passive: true});

  /* a heading that states a finding, with its plain label as a small line above */
  const finding = (h2, label, text) => { let k = h2.previousElementSibling; if (!k || !k.classList.contains('ax-kick')) { k = document.createElement('p'); k.className = 'ax-kick'; h2.before(k); }
    k.hidden = !text; k.textContent = label; h2.textContent = text || label; };
  const svg = (el, w, h, label) => { el.innerHTML = ''; return d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', label); };
  const key = (el, items) => { const k = document.createElement('div'); k.className = 'ax-key'; items.forEach((t) => { const s = document.createElement('span'); s.innerHTML = t; k.appendChild(s); }); el.appendChild(k); };
  const swatch = (color, dash) => `<i class="ln" style="border-top-color:${color}${dash ? ';border-top-style:dashed' : ''}"></i>`;

  /* a line chart over years: series [{name, pts: [[year, value or null]], color, dash, hollow, w, r}];
     o: {label, xfmt, yfmt, gap: [years with no figures], mark: [year, text] (a new school number from that year), max} */
  function lines(el, series, o) {
    const W = width(el), narrow = W < 520, H = narrow ? 230 : 280, m = {t: 14, r: 16, b: 30, l: narrow ? 44 : 56};
    const all = series.flatMap((s) => s.pts), ys = all.map((p) => p[1]).filter((v) => v != null), yfmt = o.yfmt || ((v) => v.toLocaleString('en-GB'));
    const x0 = d3.min(all, (p) => p[0]), x1 = d3.max(all, (p) => p[0]);
    const x = d3.scaleLinear().domain(x0 === x1 ? [x0 - 1, x1 + 1] : [x0, x1]).range([m.l, W - m.r]);
    const top = o.max || (d3.max(ys) || 1) * 1.08, y = d3.scaleLinear().domain([0, top]).nice(5).range([H - m.b, m.t]);
    const g = svg(el, W, H, o.label);
    g.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', GRID);
    g.append('g').attr('font-size', 12).attr('fill', MUTED).selectAll('text').data(y.ticks(5)).join('text').attr('x', m.l - 8).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').text(yfmt);
    const step = Math.max(1, Math.ceil((x1 - x0 + 1) / (narrow ? 5 : 9))), tx = d3.range(x0, x1 + 1).filter((v) => (v - x0) % step === 0 || v === x1);
    g.append('g').attr('font-size', 12).attr('fill', MUTED).selectAll('text').data(tx).join('text').attr('x', x).attr('y', H - 8).attr('text-anchor', 'middle').text((v) => (o.xfmt || ay)(v));
    if (o.mark && o.mark[0] > x0 && o.mark[0] <= x1) {          // where the school's present number begins: a thin rule, no colour
      const mx = x(o.mark[0] - 0.5);
      g.append('line').attr('x1', mx).attr('x2', mx).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', SLATE).attr('stroke-dasharray', '2 3');
      g.append('text').attr('x', mx + 4).attr('y', m.t + 10).attr('font-size', 11).attr('fill', MUTED).text(o.mark[1]);
    }
    if (o.gap) series.forEach((s) => o.gap.forEach((v) => { if (v > x0 && v < x1 && !s.pts.some((p) => p[0] === v)) { s.pts = s.pts.concat([[v, null]]).sort((a, b) => a[0] - b[0]); } }));          // a year with no figures breaks the line
    series.forEach((s) => {
      const ln = d3.line().defined((p) => p[1] != null && !(o.gap && o.gap.includes(p[0]))).x((p) => x(p[0])).y((p) => y(p[1]));
      g.append('path').attr('d', ln(s.pts)).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', s.w || 2.5).attr('stroke-dasharray', s.dash || null);
      if (s.dots !== false) g.append('g').selectAll('circle').data(s.pts.filter((p) => p[1] != null)).join('circle').attr('cx', (p) => x(p[0])).attr('cy', (p) => y(p[1])).attr('r', s.r || 3.5)
        .attr('fill', s.hollow ? '#fff' : s.color).attr('stroke', s.color).attr('stroke-width', 1.5);
    });
    const yrs = [...new Set(all.map((p) => p[0]))].sort((a, b) => a - b), bw = (W - m.l - m.r) / Math.max(2, yrs.length);
    g.append('g').selectAll('rect').data(yrs).join('rect').attr('x', (v) => x(v) - bw / 2).attr('width', bw).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointerenter pointermove click', (ev, v) => { ev.stopPropagation(); showTip(ev, '<b>' + (o.xfmt || ay)(v) + '</b>' + series.map((s) => { const p = s.pts.find((q) => q[0] === v); return '<br>' + esc(s.name) + ': ' + (p && p[1] != null ? (o.tfmt || fmt)(p[1]) : '–'); }).join('')); })
      .on('pointerleave', hideTip);
    key(el, series.map((s) => swatch(s.color, s.dash) + ' ' + esc(s.name)));
  }

  window.PL = {INK, MUTED, SLATE, PALE, GRID, BRASS, $, fmt, pc, ay, plural, date, width, esc, local, href, ahref, cap1, lastOf, showTip, hideTip, finding, svg, key, swatch, lines};
})();
