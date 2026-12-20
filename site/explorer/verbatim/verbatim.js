// Verbatim: how Ofsted writes report cards (/explorer/verbatim/).
// Draws the agreed figures from /explorer/verbatim/data/language.json (built by scripts/language/build_page.py from
// the committed tables in data/derived/report_language/), and runs the phrase search against static shards:
//   data/search/NNN.json  phrase -> [counts by scope, snippet ids by scope]; NNN = FNV-1a 32-bit of the phrase mod nshard
//   data/snip/NNN.json    the snippet sentences, `chunk` to a file
// Nothing here names a school. Figures for fewer than 10 reports arrive already suppressed (-1 "<10", -2 "withheld").
(() => {
  // exhibit.js (chart, table, downloads) expects the Explorer's page objects; this page has no school
  window.OE = window.OE || {};
  if (!window.dash) window.dash = {onData() {}, data() { return {}; }};
  const OE = window.OE; OE.xd = OE.xd || {};

  const NS = 'http://www.w3.org/2000/svg';
  const INK = '#0B1A2E', INK2 = '#33405A', MUTED = '#55627A', GRID = '#EEF0F3', AXIS = '#C2C8D2', BRASS = '#C9A24B', BAND = '#E3E6EB';
  const GC = {'Exceptional': '#0176E0', 'Strong standard': '#33903C', 'Expected standard': '#5CD168', 'Needs attention': '#FF8341', 'Urgent improvement': '#CE1E02'};
  const READ = {'Well above': '#1E544D', 'Above': '#2F6F66', 'Close to': '#55627A', 'Below': '#A3402B', 'Well below': '#7A2617'};
  const POS = '#1E544D', NEG = '#A3402B';
  const OUTLINE = 'rgba(11,26,46,.55)';
  const GRADES = ['Exceptional', 'Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement'];
  const PHASES = ['Primary', 'Secondary', 'Special', 'Nursery', 'Alternative provision'];
  // months as data gives them ('2026-10', or '2025-12+2026-01' for merged months): the refresh adds months each month
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const mName = (m, long) => (long ? MONL : MON)[Number(m.slice(5, 7)) - 1];
  const periodLabel = (p) => { const ms = p.split('+'), a = ms[0], b = ms[ms.length - 1], y = (m) => m.slice(0, 4);
    if (ms.length === 1) return `${mName(a)} ${y(a)}`;
    const j = ms.length > 2 ? ' to ' : ' and ';
    return y(a) === y(b) ? `${mName(a)}${j}${mName(b)} ${y(b)}` : `${mName(a)} ${y(a)}${j}${mName(b)} ${y(b)}`; };
  const longDate = (iso) => `${Number(iso.slice(8, 10))} ${MONL[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
  const V2_FROM = '2026-09';   // toolkit 2.0 from 7 September 2026 (no inspection between 1 and 7 September)
  let PERIODS = [];
  const SCOPES = ['Any graded area', 'Inclusion', 'Curriculum and teaching', 'Achievement', 'Attendance and behaviour', 'Personal development and wellbeing', 'Early years', 'Post-16 provision', 'Leadership and governance', 'Next steps'];
  const AREA_KEYS = ['inclusion', 'curriculum_teaching', 'achievement', 'attendance_behaviour', 'personal_development', 'early_years', 'post16', 'leadership_governance'];
  // refreshed figures carry the cut-off of the data they come from; the pre-registered findings keep theirs
  const srcTo = (iso) => `Ofsted report cards, inspections 10 November 2025 to ${longDate(iso)} (Open Government Licence v3.0; names removed); refreshed monthly, mrkdltn.com/explorer/verbatim.`;
  const SRC_F = 'Ofsted report cards, inspections 10 November 2025 to 28 November 2026 (Open Government Licence v3.0; names removed); pre-registered analysis agreed 28 November 2026, mrkdltn.com/explorer/verbatim.';
  const cnt = (v) => Number(v).toLocaleString('en-GB');
  const pc = (v, d) => (v === null || v === undefined || isNaN(v) ? '' : (Math.round(v * 100 * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).toFixed(d || 0) + '%');
  const sign = (v, d) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const sv = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) if (a[k] !== null && a[k] !== undefined) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const tx = (p, x, y, s, cls, anchor, extra) => { const t = sv('text', Object.assign({x, y, class: cls || 'lb', 'text-anchor': anchor || 'start'}, extra || {}), p); t.textContent = s; return t; };
  const svgRoot = (W, H, label) => sv('svg', {viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'rl-svg', role: 'img', 'aria-label': label});
  const meas = (() => { const c = document.createElement('canvas').getContext('2d'); return (s, px, w) => { c.font = (w || 400) + ' ' + px + 'px "Hanken Grotesk", Arial, sans-serif'; return c.measureText(s).width; }; })();
  const wrapPx = (s, px, width, w) => { const out = []; let line = ''; String(s).split(' ').forEach((word) => { const t = line ? line + ' ' + word : word; if (meas(t, px, w) > width && line) { out.push(line); line = word; } else line = t; }); if (line) out.push(line); return out; };
  const nice = (v) => { const steps = [0.05, 0.1, 0.2, 0.25, 0.4, 0.5, 0.6, 0.8, 1]; return steps.find((s) => s >= v - 1e-9) || 1; };
  const widthOf = (host) => Math.max(300, Math.floor(host.getBoundingClientRect().width || host.clientWidth || 300));
  const tip = (node, s) => { node.setAttribute('data-tip', s); node.setAttribute('tabindex', '0'); node.setAttribute('aria-label', s); node.setAttribute('role', 'img'); return node; };
  const press = (box, attr, v) => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === String(v))));

  // ---------- tooltips: one floating box that always stays on screen (as in the Explorer) ----------
  (() => {
    const box = el('div', 'rl-float'); box.id = 'rl-float'; box.setAttribute('role', 'tooltip'); box.hidden = true; document.body.append(box);
    let cur = null;
    const place = (n) => { const r = n.getBoundingClientRect(); box.style.maxWidth = Math.min(320, innerWidth - 24) + 'px'; box.style.left = '0px'; box.style.top = '0px'; box.hidden = false;
      const w = box.offsetWidth, h = box.offsetHeight; const left = Math.max(12, Math.min(r.left, innerWidth - w - 12));
      let top = r.bottom + 8; if (top + h > innerHeight - 12 && r.top - h - 8 > 12) top = r.top - h - 8;
      box.style.left = Math.round(left) + 'px'; box.style.top = Math.round(Math.max(12, top)) + 'px'; };
    const show = (n) => { const t = n.getAttribute('data-tip'); if (!t) return; if (cur && cur !== n) cur.removeAttribute('aria-describedby'); cur = n; box.textContent = t; place(n); n.setAttribute('aria-describedby', 'rl-float'); };
    const hide = () => { if (cur) cur.removeAttribute('aria-describedby'); cur = null; box.hidden = true; };
    document.addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; const n = e.target.closest && e.target.closest('[data-tip]'); if (n) { if (n !== cur) show(n); } else if (cur && document.activeElement !== cur) hide(); });
    document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; const n = e.target.closest && e.target.closest('[data-tip]'); if (n) { if (n === cur) hide(); else show(n); } else hide(); });
    document.addEventListener('focusin', (e) => { const n = e.target.closest && e.target.closest('[data-tip]'); if (n) show(n); });
    document.addEventListener('focusout', () => { if (!cur || !cur.matches(':hover')) hide(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
    addEventListener('scroll', () => { if (cur) place(cur); }, {passive: true}); addEventListener('resize', hide);
  })();

  // ---------- method tabs ----------
  (() => {
    const tabs = [...document.querySelectorAll('#method [role=tab]')];
    const pick = (t, focus) => { tabs.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; }); if (focus) t.focus(); };
    tabs.forEach((t, i) => { t.addEventListener('click', () => pick(t)); t.addEventListener('keydown', (e) => {
      const k = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (k) { e.preventDefault(); pick(tabs[(i + k + tabs.length) % tabs.length], true); }
      if (e.key === 'Home') { e.preventDefault(); pick(tabs[0], true); } if (e.key === 'End') { e.preventDefault(); pick(tabs[tabs.length - 1], true); } }); });
  })();

  let D = null, M = null;
  const draws = [];   // [host, fn] redrawn when the width changes

  // ======================================================================================================
  // Phrase search
  // ======================================================================================================
  const L = 'a-z\u00df-\u00f6\u00f8-\u024f#';
  const TOK = new RegExp(`and/or|[${L}]+(?:['-][${L}]+)*'?`, 'g');
  const GRADE_RE = /\b(?:exceptional|strong standard|expected standard|needs attention|urgent improvement)\b/g;
  const normalise = (t) => t.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\u00a0/g, ' ').replace(/\s*[–—−]\s*/g, ' - ').replace(/\s+/g, ' ').trim();
  const tokens = (chunk) => (chunk.match(TOK) || []).map((t) => { if (t.endsWith("'") && !/s'$/.test(t)) t = t.slice(0, -1); return /^[#'-]+$/.test(t) ? '#' : t; }).filter(Boolean);
  // the plan's preparation, as scripts/language/analysis.py does it (prepare_sentence)
  const prepare = (q) => { let s = normalise(q).toLowerCase(); s = s.replace(/\[[^\[\]]{1,40}\]/g, '\0').replace(/\d+(?:[.,:/]\d+)*/g, '#');
    const grade = GRADE_RE.test(s); GRADE_RE.lastIndex = 0; s = s.replace(GRADE_RE, '\0');
    return {grade, segs: s.split('\0').map(tokens).filter((x) => x.length)}; };
  const fnv = (s) => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; };
  const pad = (n) => String(n).padStart(3, '0');
  const cache = new Map();
  const getJSON = (url) => { if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status + ' ' + url); return r.json(); }).catch((e) => { cache.delete(url); throw e; })); return cache.get(url); };
  const shardURL = (key) => '/explorer/verbatim/data/search/' + pad(fnv(key) % M.nshard) + '.json';
  const res = document.getElementById('rl-res'), form = document.getElementById('rl-form'), qIn = document.getElementById('rl-q'), scIn = document.getElementById('rl-in');
  let S = null;   // the current result: {key, rec, scope}
  window.__rl = {};

  // a cell's figure: -1 is "<10", -2 is withheld so a "<10" cannot be worked out
  const cellText = (k, d) => (d < 10 ? 'fewer than 10 reports' : k === -1 ? '<10' : k === -2 ? 'withheld' : pc(k / d, k / d < 0.0995 && k > 0 ? 1 : 0));
  const cellTip = (k, d, what) => (d < 10 ? `${what}: fewer than 10 reports in this group, so nothing is shown.` : k === -1 ? `${what}: fewer than 10 of ${cnt(d)} reports.` : k === -2 ? `${what}: withheld, so that a smaller figure next to it cannot be worked out.` : `${what}: ${cnt(k)} of ${cnt(d)} reports (${pc(k / d, 1)}).`);

  function breakdowns(sc, arr) {
    const den = M.den[M.scopes[sc]];
    const g = sc === 0 || sc === 9 ? 'By lowest area grade' : 'By grade';
    const out = [
      {title: g, rows: GRADES.map((G, i) => ({label: G, k: arr[1 + i], d: den.grade[i], colour: GC[G]}))},
      {title: 'By phase', rows: PHASES.map((P, i) => ({label: P, k: arr[6 + i], d: den.phase[i]}))},
      {title: 'By month of inspection', rows: PERIODS.map((P, i) => ({label: periodLabel(P), k: arr[11 + i], d: den.period[i], rule: i > 0 && P.slice(0, 7) >= V2_FROM && PERIODS[i - 1].slice(0, 7) < V2_FROM ? 'Toolkit 2.0 from 7 September 2026' : null}))},
    ];
    if (sc === 0) {
      const rec = S.rec[0];
      out.push({title: 'By area: share of reports whose section uses it', rows: AREA_KEYS.map((a, i) => { const v = rec[String(i + 1)]; return {label: SCOPES[i + 1], k: v ? v[0] : 0, d: M.den[a].n}; })});
    }
    return out;
  }

  function drawSearch(host) {
    host.replaceChildren(); OE.xd.search = null;
    if (!S || !S.rec) return;
    const arr = S.rec[0][String(S.scope)];
    if (!arr || arr[0] === -1) return;
    const panels = breakdowns(S.scope, arr);
    const W = widthOf(host), cols = W >= 860 ? 2 : 1, gap = 36, pw = (W - gap * (cols - 1)) / cols;
    const lw = Math.min(190, Math.max(118, pw * 0.38)), vw = 64, bw = Math.max(60, pw - lw - vw - 8), rh = 25, ph = 30, lh = 15;
    let mx = 0; panels.forEach((p) => p.rows.forEach((r) => { if (r.d >= 10 && r.k > 0) mx = Math.max(mx, r.k / r.d); r.lines = wrapPx(r.label, 13.5, lw - 10).slice(0, 3); r.h = rh + (r.lines.length - 1) * lh; }));
    mx = nice(Math.max(mx, 0.05));
    const heights = panels.map((p) => ph + p.rows.reduce((a, r) => a + r.h + (r.rule ? 22 : 0), 0) + 26);
    const rowsOf = []; for (let i = 0; i < panels.length; i += cols) rowsOf.push(panels.slice(i, i + cols));
    const rowH = rowsOf.map((r, i) => Math.max(...heights.slice(i * cols, i * cols + cols)) + 8);
    const H = rowH.reduce((a, b) => a + b, 0);
    const svg = svgRoot(W, H, `Reports using “${S.key}”, ${lc(SCOPES[S.scope])}, by grade, phase and month`);
    let y0 = 0;
    rowsOf.forEach((row, ri) => { row.forEach((p, ci) => {
      const g = sv('g', {transform: `translate(${ci * (pw + gap)},${y0})`}, svg);
      tx(g, 0, 16, p.title, 'hd');
      let y = ph;
      const x0 = lw, yEnd = ph + p.rows.reduce((a, r) => a + r.h + (r.rule ? 22 : 0), 0);
      sv('line', {x1: x0, x2: x0, y1: y - 4, y2: yEnd, stroke: AXIS}, g);
      p.rows.forEach((r) => {
        if (r.rule) { sv('line', {x1: 0, x2: x0 + bw + vw, y1: y + 4, y2: y + 4, stroke: BRASS, 'stroke-dasharray': '3 3'}, g); tx(g, x0 + bw + vw, y + 17, r.rule.replace(' from 7 September 2026', pw < 420 ? ', 7 Sep 2026' : ' from 7 September 2026'), 'sm', 'end'); y += 22; }
        const t = sv('text', {x: 0, y: y + 16, class: 'lb', style: 'font-size:13.5px'}, g);
        r.lines.forEach((l, j) => { const ts = sv('tspan', {x: 0, dy: j ? lh : 0}, t); ts.textContent = l; });
        const ok = r.d >= 10 && r.k > 0, v = ok ? r.k / r.d : 0, by = y + (r.h - rh) / 2;
        const hit = sv('g', {}, g); tip(hit, cellTip(r.k, r.d, r.label));
        sv('rect', {x: 0, y: y, width: x0 + bw + vw, height: r.h, fill: 'transparent'}, hit);
        if (ok) sv('rect', {x: x0, y: by + 5, width: Math.max(1.5, bw * v / mx), height: rh - 10, fill: r.colour || INK2, stroke: r.colour ? OUTLINE : null, 'stroke-width': r.colour ? 0.75 : null}, hit);
        tx(hit, x0 + (ok ? bw * v / mx : 0) + 6, by + 17, r.k === 0 && r.d >= 10 ? '0%' : cellText(r.k, r.d), r.d < 10 || r.k < 0 ? 'sm' : 'val');
        y += r.h;
      });
      [0, mx / 2, mx].forEach((t) => tx(g, x0 + bw * t / mx, y + 16, (Math.round(t * 1000) / 10) + '%', 'ax', t === 0 ? 'start' : 'middle'));
    }); y0 += rowH[ri]; });
    host.append(svg);
    OE.xd.search = {svg, W, H, panels};
  }

  // where the phrase sits in a sentence, for the highlight
  const finder = (key) => new RegExp("(?<![a-z0-9'#\\u00df-\\u024f-])" + key.split(' ').map((t) => (t === '#' ? '\\d+(?:[.,:/]\\d+)*' : t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))).join("[^a-z0-9#\\u00df-\\u024f]+") + "(?![a-z0-9\\u00df-\\u024f-])");
  const finderSafe = (key) => { try { return finder(key); } catch (e) { return new RegExp(key.split(' ').map((t) => t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('[^a-z0-9#]+')); } };
  function cut(text, a, b) {
    const words = [...text.matchAll(/\S+/g)];
    if (words.length <= 45) return [text, a, b];
    let i0 = words.findIndex((w) => w.index + w[0].length > a), i1 = i0; while (i1 + 1 < words.length && words[i1 + 1].index < b) i1++;
    const room = Math.max(0, 40 - (i1 - i0 + 1)); let lo = Math.max(0, i0 - Math.floor(room / 2)); const hi = Math.min(words.length - 1, lo + 39); lo = Math.max(0, Math.min(lo, hi - 39));
    const s0 = words[lo].index, s1 = words[hi].index + words[hi][0].length, pre = lo > 0 ? '… ' : '', post = hi < words.length - 1 ? ' …' : '';
    const off = pre.length - s0; return [pre + text.slice(s0, s1) + post, a + off, b + off];
  }

  async function snippets(box, key, ids, scope) {
    box.replaceChildren();
    if (!ids || !ids.length) { box.append(el('p', 'rl-msg', scope === 9 || scope === 0 ? 'No example sentences: none of the 2,000 sections in the fixed sample of sentences uses this phrase here.' : 'No example sentences: none of the 2,000 sections in the fixed sample of sentences uses this phrase in this area.')); return; }
    const chunks = [...new Set(ids.map((i) => Math.floor(i / M.chunk)))];
    const files = await Promise.all(chunks.map((c) => getJSON('/explorer/verbatim/data/snip/' + pad(c) + '.json')));
    const by = {}; chunks.forEach((c, i) => { by[c] = files[i]; });
    const re = finderSafe(key);
    const ul = el('ul', 'rl-snips');
    ids.forEach((id) => {
      const s = by[Math.floor(id / M.chunk)][id % M.chunk]; if (!s) return;
      const [text, ph, sc, g, per] = s;
      const m = re.exec(text.toLowerCase());
      const li = el('li'), p = el('p');
      if (m) { const [t2, a, b] = cut(text, m.index, m.index + m[0].length); p.append(t2.slice(0, a), el('mark', '', t2.slice(a, b)), t2.slice(b)); } else p.textContent = cut(text, 0, 0)[0];
      const lab = sc === 9 ? `${PHASES[ph]} · Next steps · lowest area grade ${GRADES[g]} · ${periodLabel(PERIODS[per])}` : `${PHASES[ph]} · ${SCOPES[sc]} · ${GRADES[g]} · ${periodLabel(PERIODS[per])}`;
      li.append(p, el('span', 'lab', lab)); ul.append(li);
    });
    box.append(ul);
  }

  function renderResult() {
    const {key, rec} = S; const sc = S.scope;
    res.replaceChildren();
    const head = el('p', 'rl-head');
    const where = sc === 0 ? 'in any graded area section' : sc === 9 ? 'in its next steps' : `in its ${lc(SCOPES[sc])} section`;
    const den = M.den[M.scopes[sc]].n;
    const arr = rec ? rec[0][String(sc)] : null;
    if (!rec) {
      head.append('Fewer than 10 reports use ', el('q', '', key), ' anywhere, or it is not a phrase as counted here, so there is nothing to show.');
      res.append(head, el('p', 'rl-msg', 'Phrases are one to three words within a sentence. Try a shorter or more common form, or check the spelling (hyphens count: “well-being” and “wellbeing” are different words).'));
      res.dataset.state = 'done'; window.__rl.tDone = performance.now(); return;
    }
    if (!arr) head.append('No report uses ', el('q', '', key), ` ${where}.`);
    else if (arr[0] === -1) head.append('Fewer than 10 reports use ', el('q', '', key), ` ${where}, so no figures are shown.`);
    else head.append(el('q', '', key), ` is used ${where} in ${cnt(arr[0])} of ${cnt(den)} reports (${pc(arr[0] / den, 1)}).`);
    res.append(head);
    if (sc !== 0 && rec[0]['0'] && rec[0]['0'][0] > 0) { const a0 = rec[0]['0'][0]; res.append(el('p', 'rl-msg', `In any graded area: ${cnt(a0)} of ${cnt(M.den.all.n)} reports (${pc(a0 / M.den.all.n, 1)}).`)); }
    const fig = el('div', 'rl-fig'); fig.id = 'rl-s-fig'; res.append(fig);
    OE.xd.search = null; searchHost = fig; attachSearchExhibit(fig);
    drawSearch(fig); focusTables();
    window.__rl.tCounts = performance.now();
    res.dataset.state = 'counts';
    const h3 = el('h3', '', 'Example sentences'); const sbox = el('div');
    const note = el('p', 'note', 'Up to 10 sentences: a random sample, fixed in advance, of the sections that use the phrase among 2,000 sections drawn at random. Each is labelled only by phase, area, grade and month, and comes from a group of at least 10 reports. Names were removed from every report before anything was counted.');
    res.append(h3, sbox, note);
    const ids = rec[1] ? rec[1][String(sc)] : null;
    snippets(sbox, key, ids, sc).then(() => { res.dataset.state = 'done'; window.__rl.tDone = performance.now(); })
      .catch((e) => { sbox.replaceChildren(el('p', 'rl-msg', 'The example sentences could not be loaded. Please try again.')); res.dataset.state = 'done'; console.error(e); });
  }

  let searchHost = null, searchExhibit = false;
  const focusTables = () => document.querySelectorAll('.rl .oe-tw').forEach((t) => { if (!t.hasAttribute('tabindex')) { t.tabIndex = 0; t.setAttribute('role', 'region'); t.setAttribute('aria-label', 'Table, scrolls sideways on narrow screens'); } });
  function attachSearchExhibit(host) {
    // the result is rebuilt on each search; a fresh host gets its own toolbar
    OE.exhibit && OE.exhibit({name: 'phrase-search', noSchool: true, host, title: () => `Reports using “${S.key}”, ${lc(SCOPES[S.scope])}`, source: () => srcTo(M.built) + ' Figures for fewer than 10 reports are not shown.',
      table: () => { const d = OE.xd.search; if (!d) return null; const rows = [], csv = [];
        d.panels.forEach((p) => p.rows.forEach((r) => { const share = r.d >= 10 && r.k >= 0 ? pc(r.k / r.d, 1) : ''; const k = r.d < 10 ? '' : r.k === -1 ? '<10' : r.k === -2 ? 'withheld' : cnt(r.k);
          rows.push({cells: [p.title.replace(/:.*/, ''), r.label, k, cnt(r.d), r.d < 10 ? 'fewer than 10 reports' : share]}); csv.push([p.title.replace(/:.*/, ''), r.label, k.replace(/,/g, ''), r.d, r.d >= 10 && r.k >= 0 ? (r.k / r.d).toFixed(4) : '']); }));
        return {caption: `Reports using “${S.key}”`, cols: ['Breakdown', 'Group', 'Reports using it', 'Reports', 'Share'], num: [0, 0, 1, 1, 1], rows, csvCols: ['breakdown', 'group', 'reports_using', 'reports', 'share', 'phrase', 'where'], csv: csv.map((r) => r.concat([S.key, SCOPES[S.scope]]))}; },
      svg: () => { const d = OE.xd.search; return d ? {node: d.svg, w: d.W, h: d.H, live: true} : null; }});
  }

  async function search(q, scope, push) {
    const t0 = performance.now(); window.__rl = {t0};
    scope = Number(scope) || 0;
    const p = prepare(q || '');
    res.dataset.state = 'loading';
    const say = (s) => { res.replaceChildren(el('p', 'rl-msg', s)); res.dataset.state = 'done'; window.__rl.tDone = performance.now(); S = null; };
    if (!p.segs.length) return say(p.grade ? 'The grade words themselves were removed from every report before counting, so they cannot be searched. Try the words around them.' : 'Type a word or a phrase to search.');
    if (p.segs.length > 1) return say(p.grade ? 'The grade words themselves were removed before counting, and phrases do not run across them. Try the words on one side.' : 'Phrases are counted within one sentence, and names and grade words break them. Try a shorter phrase.');
    const toks = p.segs[0];
    if (toks.every((t) => t === '#')) return say('Numbers are counted together as one token, so a number on its own cannot be searched. Add the words around it.');
    if (toks.length > 3) return say('Phrases of up to three words are counted. Try the most telling three.');
    if (toks.every((t) => M.stop.includes(t))) return say('Phrases made only of common words such as “the” or “of” are not counted. Add a word that carries meaning.');
    const key = toks.join(' ');
    res.replaceChildren(el('p', 'rl-msg', 'Searching…'));
    if (push !== false) { try { history.replaceState(null, '', '#q=' + encodeURIComponent(q.trim()) + (scope ? '&in=' + scope : '')); } catch (e) { /* ignore */ } }
    try {
      const shard = await getJSON(shardURL(key)); window.__rl.tShard = performance.now();
      S = {key, rec: shard[key] || null, scope};
      renderResult();
    } catch (e) { console.error(e); say('The search tables could not be loaded. Please check your connection and try again.'); }
    window.__rl.t0 = t0;
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); search(qIn.value, scIn.value); });
  scIn.addEventListener('change', () => { if (S && S.key) { S.scope = Number(scIn.value); renderResult(); try { history.replaceState(null, '', '#q=' + encodeURIComponent(qIn.value.trim()) + (S.scope ? '&in=' + S.scope : '')); } catch (e) { /* ignore */ } } });
  const TRY = ['highly inclusive', 'however', 'not consistently', 'oracy', 'trusted adults', 'in line with'];
  const tryBox = document.getElementById('rl-try');
  TRY.forEach((t) => { const b = el('button', '', t); b.type = 'button'; b.addEventListener('click', () => { qIn.value = t; search(t, scIn.value); }); tryBox.append(b); });
  draws.push([() => searchHost, () => { if (searchHost && S) drawSearch(searchHost); }]);

  // ======================================================================================================
  // Words by grade (analysis 1)
  // ======================================================================================================
  const dist = {area: 'inclusion', run: 'Primary and secondary', hi: 'Strong standard'};
  function distComp() { const cs = D.distinctive[dist.run][dist.area]; return cs.find((c) => c.higher === dist.hi) || cs[0]; }
  function distControls() {
    const ab = document.getElementById('rl-d-area'), cb = document.getElementById('rl-d-comp'), rb = document.getElementById('rl-d-run');
    if (!ab.querySelector('button')) {
      D.areas.forEach(([k, lab]) => { const b = el('button', '', lab); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => { dist.area = k; drawDistAll(); }); ab.append(b); });
      ['Primary and secondary', 'Primary', 'Secondary'].forEach((r) => { const b = el('button', '', r === 'Primary and secondary' ? 'Primary and secondary' : r + ' only'); b.type = 'button'; b.dataset.k = r; b.addEventListener('click', () => { dist.run = r; drawDistAll(); }); rb.append(b); });
    }
    press(ab, 'k', dist.area); press(rb, 'k', dist.run);
    cb.querySelectorAll('button').forEach((b) => b.remove());
    const cs = D.distinctive[dist.run][dist.area];
    if (!cs.some((c) => c.higher === dist.hi && c.status === 'run')) { const r = cs.find((c) => c.status === 'run'); if (r) dist.hi = r.higher; }
    cs.forEach((c) => { const b = el('button', '', `${c.higher} v ${c.lower}`); b.type = 'button'; b.dataset.k = c.higher; if (c.status !== 'run') { b.disabled = true; b.title = 'Not run: fewer than 30 sections at one grade'; }
      b.addEventListener('click', () => { dist.hi = c.higher; drawDistAll(); }); cb.append(b); });
    press(cb, 'k', dist.hi);
  }
  function drawDist(host) {
    host.replaceChildren(); OE.xd.dist = null;
    const c = distComp(), note = document.getElementById('rl-d-note'), dl = document.getElementById('rl-d-dl');
    const areaLab = D.areas.find((a) => a[0] === dist.area)[1];
    const href = '/explorer/verbatim/data/csv/distinctive-' + dist.area.replace(/_/g, '-') + '.csv';
    dl.replaceChildren('Every eligible phrase\u2019s z-score for ' + lc(areaLab) + ', every comparison and run: ', Object.assign(el('a', '', 'download the CSV'), {href, download: ''}), '.');
    if (c.status !== 'run') { host.append(el('p', 'rl-msg', `Not run for ${lc(areaLab)} in this group of schools: each grade needs at least 30 sections.`)); note.textContent = ''; return; }
    const W = widthOf(host), two = W >= 760, gap = 40, pw = two ? (W - gap) / 2 : W, rh = 26, hh = 38;
    const sides = [{grade: c.higher, list: c.up, n: c.lean_hi}, {grade: c.lower, list: c.down, n: c.lean_lo}];
    const mx = Math.max(4, ...c.up.map((x) => Math.abs(x[1])), ...c.down.map((x) => Math.abs(x[1])));
    const lw = Math.min(200, Math.max(130, pw * 0.42)), vw = 44, bw = pw - lw - vw;
    const ph = (s) => hh + Math.max(1, s.list.length) * rh + 30;
    const H = two ? Math.max(ph(sides[0]), ph(sides[1])) : ph(sides[0]) + ph(sides[1]) + 16;
    const svg = svgRoot(W, H, `Phrases that lean towards ${c.higher} or ${c.lower} in ${lc(areaLab)} sections`);
    sides.forEach((s, i) => {
      const g = sv('g', {transform: two ? `translate(${i * (pw + gap)},0)` : `translate(0,${i ? ph(sides[0]) + 16 : 0})`}, svg);
      sv('rect', {x: 0, y: 4, width: 12, height: 12, fill: GC[s.grade], stroke: OUTLINE, 'stroke-width': 0.75}, g);
      tx(g, 18, 15, `Leans towards ${s.grade}`, 'hd');
      tx(g, 0, 32, s.n ? `${cnt(s.n)} phrases; the ${Math.min(s.list.length, 12)} strongest` : 'No phrase reaches 3.29 this way', 'sm');
      let y = hh;
      sv('line', {x1: lw, x2: lw, y1: y, y2: y + Math.max(1, s.list.length) * rh, stroke: AXIS}, g);
      s.list.forEach(([p, z, shi, slo, nhi, nlo]) => {
        const hit = sv('g', {}, g);
        tip(hit, `“${p}”: z = ${Math.abs(z).toFixed(1)}. In ${pc(shi, 0)} of ${c.higher} sections (${cnt(nhi)}) and ${pc(slo, 0)} of ${c.lower} sections (${cnt(nlo)}).`);
        sv('rect', {x: 0, y, width: pw, height: rh, fill: 'transparent'}, hit);
        const lab = meas(p, 14) > lw - 10 ? p.slice(0, Math.floor(p.length * (lw - 14) / meas(p, 14))) + '…' : p;
        tx(hit, lw - 8, y + 17, lab, 'lb', 'end');
        const w = bw * Math.abs(z) / mx;
        sv('rect', {x: lw, y: y + 5, width: w, height: rh - 10, fill: GC[s.grade], stroke: OUTLINE, 'stroke-width': 0.75}, hit);
        tx(hit, lw + w + 6, y + 17, Math.abs(z).toFixed(1), 'val');
        y += rh;
      });
      if (!s.list.length) y += rh;
      const t329 = lw + bw * LEAN / mx;
      sv('line', {x1: t329, x2: t329, y1: hh - 2, y2: y, stroke: BRASS, 'stroke-dasharray': '3 3'}, g);
      tx(g, t329, y + 16, '3.29', 'ax', 'middle'); tx(g, lw, y + 16, '0', 'ax', 'middle'); tx(g, lw + bw, y + 16, 'z', 'ax', 'end');
    });
    host.append(svg);
    note.textContent = `${cnt(c.eligible)} phrases were eligible in this comparison (${cnt(+c.n_hi)} sections at ${c.higher}, ${cnt(+c.n_lo)} at ${c.lower}): ${cnt(c.lean_hi)} lean towards ${c.higher} and ${cnt(c.lean_lo)} towards ${c.lower}. Bars show |z|; the dashed line is 3.29. Hover or focus on a phrase for how often each grade uses it.` + (dist.run === 'Primary and secondary' ? ' Primary and secondary schools only.' : '');
    OE.xd.dist = {svg, W, H, c, areaLab};
  }
  const LEAN = 3.29;
  let distHost = null;
  function drawDistAll() { distControls(); drawDist(distHost); }

  // ======================================================================================================
  // Toolkit echo (analysis 2)
  // ======================================================================================================
  let echoMode = 'area';
  const MLAB = new Proxy({}, {get: (_, m) => mName(String(m))});
  const MLONG = new Proxy({}, {get: (_, m) => `${mName(String(m), true)} ${String(m).slice(0, 4)}`});
  const echoMonths = () => D.echo.month.slice().sort((a, b) => (a.month < b.month ? -1 : 1));
  function drawEcho(host) {
    host.replaceChildren(); OE.xd.echo = null;
    const key = document.getElementById('rl-e-key'); key.replaceChildren();
    const W = widthOf(host);
    if (echoMode === 'area') {
      key.append(Object.assign(el('span'), {innerHTML: '<i class="dot" style="background:#0B1A2E"></i>Like for like, with 95% interval'}), Object.assign(el('span'), {innerHTML: '<i class="dot" style="background:#fff;border:2px solid #55627A;box-sizing:border-box"></i>Against the version in force'}));
      const rows = D.echo.area, narrow = W < 560, lw = narrow ? 0 : Math.min(260, W * 0.34), rh = narrow ? 46 : 32, top = 8, vw = 52;
      const pw = W - lw - vw, xmax = 10, X = (v) => lw + pw * v / xmax;
      const H = top + rows.length * rh + 30;
      const svg = svgRoot(W, H, 'Toolkit echo by evaluation area');
      [0, 2, 4, 6, 8, 10].forEach((t) => { sv('line', {x1: X(t), x2: X(t), y1: top, y2: top + rows.length * rh, stroke: GRID}, svg); tx(svg, X(t), top + rows.length * rh + 18, t + '%', 'ax', t === 0 ? 'start' : 'middle'); });
      rows.forEach((r, i) => {
        const y = top + i * rh, cy = narrow ? y + 30 : y + rh / 2;
        const hit = sv('g', {}, svg); tip(hit, `${r.area}: ${r.like_for_like.toFixed(1)}% like for like (95% interval ${r.like_for_like_lo.toFixed(1)}% to ${r.like_for_like_hi.toFixed(1)}%), ${r.in_force.toFixed(1)}% against the version in force; ${cnt(r.sections)} sections.`);
        sv('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}, hit);
        tx(hit, narrow ? 0 : 0, narrow ? y + 14 : cy + 5, r.area, 'lb');
        sv('line', {x1: X(r.like_for_like_lo), x2: X(r.like_for_like_hi), y1: cy, y2: cy, stroke: INK, 'stroke-width': 2}, hit);
        sv('circle', {cx: X(r.in_force), cy, r: 4.5, fill: '#fff', stroke: MUTED, 'stroke-width': 2}, hit);
        sv('circle', {cx: X(r.like_for_like), cy, r: 5, fill: INK}, hit);
        tx(hit, X(Math.max(r.like_for_like_hi, r.in_force)) + 10, cy + 4.5, r.like_for_like.toFixed(1) + '%', 'val');
      });
      host.append(svg); OE.xd.echo = {svg, W, H};
      return;
    }
    key.append(Object.assign(el('span'), {innerHTML: '<i class="ln"></i>Like for like'}), Object.assign(el('span'), {innerHTML: '<i class="bd"></i>95% interval'}), Object.assign(el('span'), {innerHTML: '<i class="ln d"></i>Against the version in force'}));
    const rows = echoMonths();
    const m = {t: 22, r: 16, b: 34, l: 44}, H = 300, pw = W - m.l - m.r, ph = H - m.t - m.b, ymax = 6;
    const X = (i) => m.l + pw * (i + 0.5) / rows.length, Y = (v) => m.t + ph * (1 - v / ymax);
    const svg = svgRoot(W, H, 'Toolkit echo by month of inspection');
    [0, 2, 4, 6].forEach((t) => { sv('line', {x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), stroke: t ? GRID : AXIS}, svg); tx(svg, m.l - 6, Y(t) + 4, t + '%', 'ax', 'end'); });
    const area = rows.map((r, i) => `${X(i)},${Y(r.like_for_like_hi)}`).concat(rows.map((r, i) => `${X(i)},${Y(r.like_for_like_lo)}`).reverse());
    sv('polygon', {points: area.join(' '), fill: BAND}, svg);
    sv('polyline', {points: rows.map((r, i) => `${X(i)},${Y(r.in_force)}`).join(' '), fill: 'none', stroke: MUTED, 'stroke-width': 1.75, 'stroke-dasharray': '5 4'}, svg);
    sv('polyline', {points: rows.map((r, i) => `${X(i)},${Y(r.like_for_like)}`).join(' '), fill: 'none', stroke: INK, 'stroke-width': 2.5}, svg);
    const ci = rows.findIndex((r) => r.month >= V2_FROM), xc = (X(ci - 1) + X(ci)) / 2;
    sv('line', {x1: xc, x2: xc, y1: m.t - 6, y2: H - m.b, stroke: BRASS, 'stroke-dasharray': '3 3', 'stroke-width': 1.5}, svg);
    tx(svg, xc - 6, m.t - 8, W < 520 ? 'Toolkit 2.0' : 'Toolkit 2.0 from 7 September 2026', 'sm', 'end');
    rows.forEach((r, i) => {
      const hit = sv('g', {}, svg); tip(hit, `${MLONG[r.month]}: ${r.like_for_like.toFixed(2)}% like for like (95% interval ${r.like_for_like_lo.toFixed(2)}% to ${r.like_for_like_hi.toFixed(2)}%), ${r.in_force.toFixed(2)}% against the version in force; ${cnt(r.reports)} reports.`);
      sv('rect', {x: X(i) - pw / rows.length / 2, y: m.t, width: pw / rows.length, height: ph, fill: 'transparent'}, hit);
      sv('circle', {cx: X(i), cy: Y(r.like_for_like), r: 3.5, fill: INK}, hit);
      tx(svg, X(i), H - m.b + 18, MLAB[r.month], 'ax', 'middle');
      if (i === 0 || r.month.slice(0, 4) !== rows[i - 1].month.slice(0, 4)) tx(svg, X(i), H - m.b + 32, r.month.slice(0, 4), 'ax', 'middle');
    });
    host.append(svg); OE.xd.echo = {svg, W, H};
  }
  function echoTable() {
    if (echoMode === 'area') return {caption: 'Toolkit echo by area', cols: ['Area', 'Sections', 'Like for like %', '95% interval', 'Against version in force %'], num: [0, 1, 1, 0, 1],
      rows: D.echo.area.map((r) => ({cells: [r.area, cnt(r.sections), r.like_for_like.toFixed(2), `${r.like_for_like_lo.toFixed(2)} to ${r.like_for_like_hi.toFixed(2)}`, r.in_force.toFixed(2)]})),
      csvCols: ['area', 'sections', 'like_for_like_pct', 'lo', 'hi', 'in_force_pct', 'in_force_lo', 'in_force_hi'], csv: D.echo.area.map((r) => [r.area, r.sections, r.like_for_like, r.like_for_like_lo, r.like_for_like_hi, r.in_force, r.in_force_lo, r.in_force_hi])};
    const rows = echoMonths();
    return {caption: 'Toolkit echo by month', cols: ['Month', 'Reports', 'Like for like %', '95% interval', 'Against version in force %'], num: [0, 1, 1, 0, 1],
      rows: rows.map((r) => ({cells: [MLONG[r.month], cnt(r.reports), r.like_for_like.toFixed(2), `${r.like_for_like_lo.toFixed(2)} to ${r.like_for_like_hi.toFixed(2)}`, r.in_force.toFixed(2)]})),
      note: `Complete months only, to ${MLONG[D.summary.last_complete_month]}; later months are added as their report cards are published. A month with fewer than 10 reports is not shown. No inspections took place in August.`,
      csvCols: ['month', 'reports', 'sections', 'like_for_like_pct', 'lo', 'hi', 'in_force_pct', 'in_force_lo', 'in_force_hi'], csv: rows.map((r) => [r.month, r.reports, r.sections, r.like_for_like, r.like_for_like_lo, r.like_for_like_hi, r.in_force, r.in_force_lo, r.in_force_hi])};
  }

  // ======================================================================================================
  // Next-steps themes (analysis 3)
  // ======================================================================================================
  let nsPhase = 'All phases';
  const NSG = ['Strong standard', 'Expected standard', 'Needs attention', 'Urgent improvement'];
  const SHORT = {'Personal development, wider curriculum and preparation for life': 'Personal development and wider curriculum', 'Assessment, checking understanding and closing gaps': 'Assessment and checking understanding', 'Reading, writing, language and number foundations': 'Reading, writing and number foundations', 'Leadership oversight, evaluation and governance': 'Leadership oversight and governance'};
  function nsRows() {
    const T = D.themes, warn = new Set(T.validation.filter((v) => v.warn).map((v) => v.theme));
    const all = T.rows.filter((r) => r[0] === 'all reports' && r[1] === nsPhase && r[3] !== 'other');
    const by = {}; T.rows.filter((r) => r[0] === 'lowest area grade' && r[1] === nsPhase).forEach((r) => { (by[r[3]] = by[r[3]] || {})[r[2]] = r; });
    return all.sort((a, b) => (b[6] || 0) - (a[6] || 0)).map((r) => ({theme: r[3], label: T.labels[r[3]], all: r, g: by[r[3]] || {}, warn: warn.has(r[3])}));
  }
  function drawNS(host) {
    host.replaceChildren(); OE.xd.ns = null;
    const key = document.getElementById('rl-n-key'); key.replaceChildren();
    NSG.forEach((G) => key.append(Object.assign(el('span'), {innerHTML: `<i class="dot" style="background:${GC[G]};border:1px solid ${OUTLINE};box-sizing:border-box"></i>Lowest area grade ${G}`})));
    key.append(Object.assign(el('span'), {innerHTML: '<span style="color:#7A2617;font-weight:600">&dagger;</span>&nbsp;Precision below 0.8'}));
    const rows = nsRows(), W = widthOf(host), narrow = W < 640;
    const lw = narrow ? 0 : Math.min(300, W * 0.36), rh = narrow ? 52 : 40, top = 4, pr = 14;
    const pw = W - lw - pr, X = (v) => lw + pw * v;
    const H = top + rows.length * rh + 30;
    const svg = svgRoot(W, H, `Next-steps themes by lowest area grade, ${nsPhase.toLowerCase()}`);
    [0, 0.25, 0.5, 0.75, 1].forEach((t) => { sv('line', {x1: X(t), x2: X(t), y1: top, y2: top + rows.length * rh, stroke: GRID}, svg); tx(svg, X(t), top + rows.length * rh + 18, pc(t), 'ax', t === 0 ? 'start' : t === 1 ? 'end' : 'middle'); });
    rows.forEach((r, i) => {
      const y = top + i * rh, cy = narrow ? y + 36 : y + rh / 2;
      const lab = (narrow ? (SHORT[r.label] || r.label) : r.label) + (r.warn ? ' †' : '');
      const lines = narrow ? [lab] : wrapPx(lab, 14, lw - 14);
      const tl = sv('text', {x: 0, y: narrow ? y + 16 : cy + 5 - (lines.length - 1) * 8, class: 'lb' + (r.warn ? ' w' : '')}, svg);
      lines.slice(0, 2).forEach((l, j) => { const ts = sv('tspan', {x: 0, dy: j ? 16 : 0}, tl); ts.textContent = l; });
      const pts = NSG.map((G) => ({G, r: r.g[G]})).filter((d) => d.r && d.r[6] !== null && d.r[4] >= 10 && d.r[5] !== '<10');
      if (pts.length > 1) { const xs = pts.map((d) => X(d.r[6])); sv('line', {x1: Math.min(...xs), x2: Math.max(...xs), y1: cy, y2: cy, stroke: AXIS, 'stroke-width': 2}, svg); }
      NSG.forEach((G) => { const d = r.g[G]; if (!d || d[6] === null || d[5] === '<10') return; const hit = sv('g', {}, svg);
        tip(hit, `${r.label}${r.warn ? ' (precision below 0.8)' : ''}: ${pc(d[6])} of reports whose lowest area grade is ${G} (95% interval ${pc(d[7])} to ${pc(d[8])}; ${cnt(d[5])} of ${cnt(d[4])}).`);
        sv('circle', {cx: X(d[6]), cy, r: 6.5, fill: GC[G], stroke: OUTLINE, 'stroke-width': 1}, hit); });
    });
    host.append(svg); OE.xd.ns = {svg, W, H, rows};
  }
  function nsTable() {
    const rows = nsRows(); const cell = (d) => (!d ? '' : d[5] === '<10' || d[6] === null ? '<10' : `${pc(d[6])} (${pc(d[7])}–${pc(d[8])})`);
    return {caption: 'Next-steps themes by lowest area grade', cols: ['Theme', 'All reports'].concat(NSG.map((G) => 'Lowest: ' + G)), num: [0, 1, 1, 1, 1, 1],
      rows: rows.map((r) => ({cells: [r.label + (r.warn ? ' † precision below 0.8' : ''), pc(r.all[6])].concat(NSG.map((G) => cell(r.g[G])))})),
      note: `${nsPhase}. Share of reports with at least one next step carrying the theme, with Wilson 95% intervals. † The word list for this theme was right less than 80% of the time when it matched (precision below 0.8).`,
      csvCols: ['phase', 'theme', 'precision_below_0_8', 'lowest_area_grade', 'reports', 'carrying', 'share', 'lo', 'hi'],
      csv: [].concat(...rows.map((r) => [['All', r.all]].concat(NSG.map((G) => [G, r.g[G]])).filter((x) => x[1]).map(([G, d]) => [nsPhase, r.label, r.warn ? 'yes' : 'no', G, d[4], d[5], d[6] === null ? '' : d[6], d[7] === null ? '' : d[7], d[8] === null ? '' : d[8]])))};
  }

  // ======================================================================================================
  // Deprivation (analysis 4)
  // ======================================================================================================
  const DEP = [{o: 'log_words', label: 'Length of section', unit: '%', thr: 5, ax: 6, d: 2, what: 'difference in words'}, {o: 'hedges_per_100', label: 'Hedging', unit: ' per 100 words', thr: 0.2, ax: 0.3, d: 2, what: 'hedges per 100 words'},
    {o: 'echo_like_for_like', label: 'Toolkit echo', unit: ' points', thr: 1, ax: 1.2, d: 2, what: 'percentage points of words'}];
  function drawDep(host) {
    host.replaceChildren(); OE.xd.dep = null;
    const W = widthOf(host), narrow = W < 680, lw = narrow ? 0 : 190, rw = narrow ? 0 : 230, rh = narrow ? 132 : 78;
    const pw = W - lw - rw - (narrow ? 0 : 20), H = DEP.length * rh + 6;
    const svg = svgRoot(W, H, 'Most against least deprived fifth: three outcomes, each with its interval and the smallest difference that matters');
    DEP.forEach((d, i) => {
      const r = D.deprivation.find((x) => x.analysis === 'headline' && x.outcome === d.o);
      const y = i * rh, x0 = lw, cy = narrow ? y + 84 : y + 30, X = (v) => x0 + pw * (v + d.ax) / (2 * d.ax);
      tx(svg, 0, narrow ? y + 16 : cy + 5, d.label, 'lb b');
      sv('rect', {x: X(-d.thr), y: cy - 14, width: X(d.thr) - X(-d.thr), height: 28, fill: BAND}, svg);
      sv('line', {x1: X(0), x2: X(0), y1: cy - 18, y2: cy + 18, stroke: MUTED}, svg);
      const hit = sv('g', {}, svg);
      tip(hit, `${d.label}: ${sign(r.estimate, d.d)}${d.unit} (95% interval ${sign(r.lo, d.d)} to ${sign(r.hi, d.d)}), against a smallest difference that matters of ±${d.thr}${d.unit}. Holm p = ${r.p_holm < 0.0001 ? '<0.0001' : r.p_holm.toFixed(4)}. Reading: ${r.reading}.`);
      sv('line', {x1: X(r.lo), x2: X(r.hi), y1: cy, y2: cy, stroke: INK, 'stroke-width': 2.5}, hit);
      sv('circle', {cx: X(r.estimate), cy, r: 6, fill: INK}, hit);
      sv('rect', {x: x0, y: cy - 16, width: pw, height: 32, fill: 'transparent'}, hit);
      [-d.thr, 0, d.thr].forEach((t) => tx(svg, X(t), cy + 32, (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(t) + (t ? (d.unit === '%' ? '%' : '') : ''), 'ax', 'middle'));
      const tx0 = narrow ? 0 : W - rw, ty = narrow ? y + 38 : cy - 4;
      tx(svg, tx0, ty, `${sign(r.estimate, d.d)}${d.unit} (${sign(r.lo, d.d)} to ${sign(r.hi, d.d)})`, 'val');
      tx(svg, tx0, ty + 18, 'No meaningful difference', 'sm');
    });
    host.append(svg); OE.xd.dep = {svg, W, H};
  }
  function depTable() {
    const rows = DEP.map((d) => ({d, r: D.deprivation.find((x) => x.analysis === 'headline' && x.outcome === d.o)}));
    return {caption: 'Most against least deprived fifth', cols: ['Outcome', 'Estimate', '95% interval', 'Holm p', 'Smallest difference that matters', 'Reading'], num: [0, 1, 0, 1, 1, 0],
      rows: rows.map(({d, r}) => ({cells: [d.label + ' (' + d.what + ')', sign(r.estimate, d.d) + d.unit, `${sign(r.lo, d.d)} to ${sign(r.hi, d.d)}`, r.p_holm < 0.0001 ? '<0.0001' : r.p_holm.toFixed(4), '±' + d.thr + d.unit, r.reading]})),
      note: 'Primaries and secondaries in IDACI fifths 1 and 5; 11,304 sections in 1,651 reports. Estimates are for fifth 5 against fifth 1, holding area, grade, phase and month constant.',
      csvCols: ['outcome', 'estimate', 'lo', 'hi', 'p_holm', 'smallest_difference', 'reading', 'sections', 'reports'], csv: rows.map(({d, r}) => [d.label, r.estimate, r.lo, r.hi, r.p_holm, d.thr, r.reading, r.sections, r.reports])};
  }

  // ======================================================================================================
  // Words against data (analysis 7)
  // ======================================================================================================
  const BANDS = ['Well above', 'Above', 'Close to', 'Below', 'Well below'];
  const crossOf = (band, reading) => D.words.cross.find((r) => r.bands === 'five (plan)' && r.data_band === band && r.section_reading === reading);
  function drawWords(host) {
    host.replaceChildren(); OE.xd.words = null;
    const key = document.getElementById('rl-w-key'); key.replaceChildren();
    key.append(Object.assign(el('span'), {innerHTML: `<i style="background:${NEG}"></i>Wholly negative about results`}), Object.assign(el('span'), {innerHTML: `<i style="background:${POS}"></i>Wholly positive about results`}));
    const W = widthOf(host), narrow = W < 640, lw = narrow ? 0 : 230, rh = narrow ? 52 : 36, top = 26, gap = 8;
    const pw = W - lw, half = (pw - gap) / 2, mid = lw + half + gap / 2, xmax = 0.8;
    const rows = BANDS.concat(['All']), H = top + rows.length * rh + 28;
    const svg = svgRoot(W, H, 'Share of secondary schools whose achievement text is wholly positive or wholly negative about results, by the 2024/25 reading against similar schools');
    tx(svg, mid - 6, 14, '← wholly negative', 'sm', 'end'); tx(svg, mid + 6, 14, 'wholly positive →', 'sm');
    rows.forEach((b, i) => {
      const y = top + i * rh, cy = narrow ? y + 34 : y + rh / 2;
      const n = crossOf(b, 'positive').n;
      if (READ[b]) sv('rect', {x: 0, y: (narrow ? y + 6 : cy - 6), width: 12, height: 12, fill: READ[b]}, svg);
      tx(svg, READ[b] ? 18 : 0, narrow ? y + 16 : cy + 5, (b === 'All' ? 'All secondaries' : b + ' similar schools') + ` (${cnt(n)})`, b === 'All' ? 'lb b' : 'lb');
      [['negative', -1, NEG], ['positive', 1, POS]].forEach(([rd, dir, col]) => {
        const c = crossOf(b, rd); const hit = sv('g', {}, svg);
        const small = c.k === '<10';
        tip(hit, small ? `${b}: fewer than 10 of ${cnt(c.n)} schools have achievement text wholly ${rd} about results (${c.share}).` : `${b}: ${pc(+c.share)} of ${cnt(c.n)} schools (${cnt(c.k)}) have achievement text wholly ${rd} about results (95% interval ${pc(+c.lo)} to ${pc(+c.hi)}).`);
        sv('rect', {x: dir > 0 ? mid : mid - half, y: cy - 12, width: half, height: 24, fill: 'transparent'}, hit);
        if (small) { tx(hit, mid + dir * 8, cy + 4.5, '<10', 'sm', dir > 0 ? 'start' : 'end'); return; }
        const w = half * (+c.share) / xmax;
        sv('rect', {x: dir > 0 ? mid : mid - w, y: cy - 9, width: Math.max(1, w), height: 18, fill: col}, hit);
        tx(hit, dir > 0 ? mid + w + 6 : mid - w - 6, cy + 4.5, pc(+c.share), 'val', dir > 0 ? 'start' : 'end');
      });
    });
    sv('line', {x1: mid, x2: mid, y1: top - 4, y2: top + rows.length * rh, stroke: AXIS}, svg);
    [0.4, 0.8].forEach((t) => { tx(svg, mid + half * t / xmax, top + rows.length * rh + 18, pc(t), 'ax', t === 0.8 ? 'end' : 'middle'); tx(svg, mid - half * t / xmax, top + rows.length * rh + 18, pc(t), 'ax', t === 0.8 ? 'start' : 'middle'); });
    host.append(svg); OE.xd.words = {svg, W, H};
  }
  function wordsTable() {
    const R = ['positive', 'negative', 'level', 'mixed', 'no results statement'];
    const cell = (c) => (c.k === '<10' ? '<10' : `${pc(+c.share)} (${cnt(c.k)})`);
    const rows = BANDS.concat(['All']).map((b) => ({cells: [b, cnt(crossOf(b, 'positive').n)].concat(R.map((r) => cell(crossOf(b, r))))}));
    return {caption: 'Achievement text about results, by the 2024/25 gap to similar schools', cols: ['2024/25 gap to similar schools', 'Schools', 'Wholly positive', 'Wholly negative', 'Level', 'Mixed', 'No results statement'], num: [0, 1, 1, 1, 1, 1, 1], rows,
      note: 'Secondary schools only. Row shares. A group of 1 to 9 schools is shown as "<10". Spearman correlation between the gap and net direction: 0.567 (0.516 to 0.611), 810 schools.',
      csvCols: ['band', 'reading', 'schools', 'count', 'share', 'lo', 'hi'], csv: D.words.cross.filter((r) => r.bands === 'five (plan)').map((r) => [r.data_band, r.section_reading, r.n, r.k, r.share, r.lo, r.hi])};
  }

  // ---------- validation tables (method) ----------
  function valTables() {
    const mk = (host, cols, rows) => { const t = el('table'); const h = el('tr'); cols.forEach((c, i) => { const th = el('th', i ? 'n' : '', c); th.scope = 'col'; h.append(th); }); const th = el('thead'); th.append(h); t.append(th);
      const b = el('tbody'); rows.forEach((r) => { const tr = el('tr'); r.forEach((v, i) => tr.append(el('td', i ? 'n' : '', v))); b.append(tr); }); t.append(b); host.append(t); };
    mk(document.getElementById('rl-v-ns'), ['Theme', 'Hand', 'Word list', 'Both', 'Precision', 'Recall'], D.themes.validation.filter((v) => v.theme !== 'other').map((v) => [v.label + (v.warn ? ' †' : ''), v.hand, v.lexicon, v.both, v.precision.toFixed(2), v.recall === null ? 'none to find' : v.recall.toFixed(2)]));
    mk(document.getElementById('rl-v-rs'), ['Direction', 'Hand', 'Word list', 'Both', 'Precision', 'Recall'], D.words.validation.map((v) => [v.direction.charAt(0).toUpperCase() + v.direction.slice(1), v.hand, v.lexicon, v.both, (+v.precision).toFixed(2), (+v.recall).toFixed(2)]));
  }

  // ======================================================================================================
  function init() {
    distHost = document.getElementById('rl-d-fig');
    const hosts = {dist: distHost, echo: document.getElementById('rl-e-fig'), ns: document.getElementById('rl-n-fig'), dep: document.getElementById('rl-p-fig'), words: document.getElementById('rl-w-fig')};
    drawDistAll(); drawEcho(hosts.echo); drawNS(hosts.ns); drawDep(hosts.dep); drawWords(hosts.words); valTables();
    draws.push([() => hosts.dist, () => drawDist(hosts.dist)], [() => hosts.echo, () => drawEcho(hosts.echo)], [() => hosts.ns, () => drawNS(hosts.ns)], [() => hosts.dep, () => drawDep(hosts.dep)], [() => hosts.words, () => drawWords(hosts.words)]);
    const live = (k) => () => { const d = OE.xd[k]; return d ? {node: d.svg, w: d.W, h: d.H, live: true} : null; };
    if (OE.exhibit) {
      OE.exhibit({name: 'language-by-grade', noSchool: true, host: hosts.dist, title: () => { const d = OE.xd.dist; return d ? `Phrases leaning towards ${d.c.higher} or ${d.c.lower}: ${lc(d.areaLab)}` : 'Phrases by grade'; }, source: () => srcTo(D.summary.cutoff) + ' Weighted log-odds ratio with an informative Dirichlet prior (Monroe, Colaresi and Quinn, 2008); leans towards = |z| ≥ 3.29.',
        table: () => { const d = OE.xd.dist; if (!d) return null; const c = d.c; const rows = [], csv = [];
          [[c.higher, c.up], [c.lower, c.down]].forEach(([G, l]) => l.forEach(([p, z, shi, slo, nhi, nlo]) => { rows.push({cells: [G, p, Math.abs(z).toFixed(2), pc(shi), pc(slo), cnt(nhi), cnt(nlo)]}); csv.push([dist.run, d.areaLab, `${c.higher} v ${c.lower}`, G, p, z, shi, slo, nhi, nlo]); }));
          return {caption: 'Phrases by grade', cols: ['Leans towards', 'Phrase', '|z|', `Share of ${c.higher} sections`, `Share of ${c.lower} sections`, `${c.higher} sections`, `${c.lower} sections`], num: [0, 0, 1, 1, 1, 1, 1], rows,
            note: 'The 12 strongest phrases each way with |z| of at least 3.29. Every eligible phrase is in the CSV for the area, linked below the chart.', csvCols: ['schools', 'area', 'comparison', 'leans_towards', 'phrase', 'z', 'share_higher', 'share_lower', 'sections_higher', 'sections_lower'], csv}; }, svg: live('dist')});
      OE.exhibit({name: 'toolkit-echo', noSchool: true, host: hosts.echo, title: () => (echoMode === 'area' ? 'Toolkit echo by area' : 'Toolkit echo by month of inspection'), source: () => srcTo(D.summary.cutoff) + ' Ofsted, State-funded school inspection toolkit, v1.1 (5 November 2025) and v2.0 (June 2026); 95% intervals from 2,000 bootstrap resamples of reports.', table: echoTable, svg: live('echo')});
      OE.exhibit({name: 'next-steps-themes', noSchool: true, host: hosts.ns, title: () => `Next-steps themes by lowest area grade, ${nsPhase.toLowerCase()}`, key: () => '† Precision below 0.8 against hand labels: curriculum design, personal development, published outcomes, sixth form.', source: () => srcTo(D.summary.cutoff) + ' Themes from a frozen word list (this project’s grouping, not Ofsted’s). Wilson 95% intervals.', table: nsTable, svg: live('ns')});
      OE.exhibit({name: 'deprivation', noSchool: true, host: hosts.dep, title: () => 'Most against least deprived fifth, grade held constant', source: () => SRC_F + ' Ofsted management information (IDACI quintile), as at 31 October 2026. OLS, standard errors clustered by report, Holm correction.', table: depTable, svg: live('dep')});
      OE.exhibit({name: 'words-against-data', noSchool: true, host: hosts.words, title: () => 'Secondary achievement text about results, by 2024/25 gap to similar schools', source: () => SRC_F + ' DfE key stage 4 performance 2024/25 and the Explorer’s open replica of the similar-schools model. National aggregates only.', table: wordsTable, svg: live('words')});
    }
    focusTables();
    document.querySelectorAll('#rl-e-mode button').forEach((b) => b.addEventListener('click', () => { echoMode = b.dataset.mode; press(document.getElementById('rl-e-mode'), 'mode', echoMode); drawEcho(hosts.echo); }));
    document.querySelectorAll('#rl-n-phase button').forEach((b) => b.addEventListener('click', () => { nsPhase = b.dataset.p; press(document.getElementById('rl-n-phase'), 'p', nsPhase); drawNS(hosts.ns); }));
    let lastW = innerWidth, t = null;
    addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (innerWidth === lastW) return; lastW = innerWidth; draws.forEach(([h, f]) => { if (h()) f(); }); }, 150); });
  }

  // the search can run as soon as its own small file is in; the figures wait for theirs
  const fromHash = () => { const h = location.hash.replace(/^#/, ''); if (!/^q=/.test(h)) return null; const p = new URLSearchParams(h); return {q: p.get('q') || '', sc: Number(p.get('in')) || 0}; };
  // #area=achievement (no phrase) opens the page on one area: the search's scope and Words by grade. It never presets a grade.
  const areaHash = (() => { const h = location.hash.replace(/^#/, ''); if (/^q=/.test(h)) return null; const k = new URLSearchParams(h).get('area'); return AREA_KEYS.includes(k) ? k : null; })();
  if (areaHash) { dist.area = areaHash; scIn.value = String(AREA_KEYS.indexOf(areaHash) + 1); }
  getJSON('/explorer/verbatim/data/search/meta.json').then((m) => { M = m; PERIODS = m.periods; const h = fromHash(); if (h) { qIn.value = h.q; scIn.value = String(h.sc); search(h.q, h.sc, false); document.getElementById('search').scrollIntoView(); } })
    .catch((e) => { res.replaceChildren(el('p', 'rl-msg', 'The search could not be loaded. Please refresh the page.')); console.error(e); });
  form.addEventListener('submit', (e) => { if (!M) { e.preventDefault(); e.stopImmediatePropagation(); res.replaceChildren(el('p', 'rl-msg', 'Still loading the search. Try again in a moment.')); } }, true);
  getJSON('/explorer/verbatim/data/language.json').then((d) => { D = d; init(); if (areaHash) document.getElementById('distinctive').scrollIntoView(); })
    .catch((e) => { document.querySelectorAll('.rl-fig').forEach((f) => { f.replaceChildren(el('p', 'rl-msg', 'The figures could not be loaded. Please refresh the page.')); }); console.error(e); });
})();
