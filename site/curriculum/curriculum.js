/* Curriculum Explorer: the draft national curriculum (2028) beside the current one.
   Data: /curriculum/data/index.json and /curriculum/data/<subject>.json, built by scripts/build_curriculum.py.
   The address holds the choice: ?s=<subject>&ks=<KS1..KS4|all>&tab=<tab>. Every heading states a finding,
   worked out from the figures on the page; none is a judgement of either curriculum. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const KS = ['KS1', 'KS2', 'KS3', 'KS4'];
  const KSN = {KS1: 'key stage 1', KS2: 'key stage 2', KS3: 'key stage 3', KS4: 'key stage 4', all: 'all key stages'};
  const KSNum = {KS1: 'Key stage 1', KS2: 'Key stage 2', KS3: 'Key stage 3', KS4: 'Key stage 4'};
  const BANDS = [['kept', 'Carried over'], ['reworked', 'Reworked'], ['related', 'Related only'], ['new', 'New in the draft'], ['gone', 'No close match found']];
  const BL = Object.fromEntries(BANDS);
  const COL = {kept: '#0B1A2E', reworked: '#55627A', related: '#B9C1CE', new: '#C9A24B', gone: '#F1ECE0', cur: '#8A96A8', dr: '#0B1A2E'};
  const TABS = [['overview', 'Overview'], ['side', 'Side by side'], ['progression', 'Progression'], ['strands', 'Strands'], ['play', 'Draft or today?'], ['all', 'All subjects'], ['method', 'Method']];
  const CLOSES = '7 February 2027';
  const CONSULT = 'https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/';
  const PARTRX = {biology: /^Biology\b/i, chemistry: /^Chemistry\b/i, physics: /^Physics\b/i, 'food-and-nutrition': /nutrition/i};
  const P = new URLSearchParams(location.search);
  // statements shown before "Show more": 80 on a wide screen, 20 on a phone, where 80 ran to about 25 screens (26 Dec 2026)
  const LIM = matchMedia('(max-width: 640px)').matches ? 20 : 80;
  const st = {s: P.get('s') || 'english', ks: P.get('ks') || 'KS3', y: P.get('y') || '', tab: P.get('tab') || 'overview', part: P.get('p') || '',
    show: {kept: true, reworked: true, related: true, new: true}, q: '', lim: LIM, vm: 'n'};
  let IDX = null, D = null, byId = {};
  const cache = {};

  /* ---------- small helpers ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const n0 = (x) => Number(x || 0).toLocaleString('en-GB');
  const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '–';
  const pc = (a, b) => b ? 100 * a / b : 0;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const words = (n) => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || n0(n);
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const svg = (host, w, h) => { host.innerHTML = ''; const s = el('svg', {width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: 'img'}, host); nameChart(host, s); return s; };
  const text = (p, x, y, t, a) => { const e = el('text', Object.assign({x, y}, a || {}), p); e.textContent = t; return e; };
  const width = (host) => Math.max(280, host.clientWidth || host.parentNode.clientWidth || 600);
  const subjName = () => D ? D.name : '';
  const subjIn = () => !D ? '' : /^(English|Relationships)/.test(D.name) ? D.name.replace('Relationships, sex and health education', 'relationships, sex and health education') : D.name.toLowerCase();
  const ksLabel = () => st.y ? 'year ' + st.y.slice(1) : st.ks === 'all' ? 'all key stages' : KSN[st.ks];
  const atStage = () => (st.y ? 'in ' : 'at ') + ksLabel();
  const stageNum = () => st.y ? 'Year ' + st.y.slice(1) : st.ks === 'all' ? 'All key stages' : KSNum[st.ks];
  const where = () => st.ks === 'all' ? subjName() : `${subjName()} ${atStage()}`;
  // years: English, mathematics and science set out primary content by year (or pairs of years) in both curricula
  const YEARS = {KS1: ['Y1', 'Y2'], KS2: ['Y3', 'Y4', 'Y5', 'Y6']};
  const hasYears = () => !!(D && D.d.concat(D.c).some((r) => r.y && r.y.length));
  const yLab = (r) => r.y.length > 1 ? `Years ${r.y[0].slice(1)}–${r.y[r.y.length - 1].slice(1)}` : `Year ${r.y[0].slice(1)}`;
  const yNum = (y) => +y.slice(1);

  function ksl(r) {
    if (r.y && r.y.length) {
      const out = [];
      r.y.forEach((y) => { const n = +y.slice(1), k = n <= 2 ? 'KS1' : n <= 6 ? 'KS2' : n <= 9 ? 'KS3' : 'KS4'; if (!out.includes(k)) out.push(k); });
      return out;
    }
    const m = /^KS(\d)(?:-(\d))?$/.exec(r.ks || '');
    if (!m) return [r.ks];
    const out = []; for (let k = +m[1]; k <= +(m[2] || m[1]); k++) out.push('KS' + k); return out;
  }
  const inKS = (r) => (st.ks === 'all' || r._k.includes(st.ks)) && (!st.y || !(r.y && r.y.length) || r.y.includes(st.y));
  // a part of a subject the draft splits (science: biology, chemistry, physics; English: drama; design and technology: food)
  const partD = (r) => !st.part || (r.sj || [D.draft_subjects[0]]).includes(st.part);
  function partC(r) {
    if (!st.part) return true;
    const rx = PARTRX[st.part]; if (rx && rx.test(r.st || '')) return true;
    if (Object.entries(PARTRX).some(([k, x]) => k !== st.part && D.draft_subjects.includes(k) && x.test(r.st || ''))) return false;
    const ms = (r.set || [r.m]).map((id) => byId[id]).filter(Boolean);
    return ms.some((o) => partD(o));
  }
  const partName = () => st.part ? (D.draft_names[st.part] || st.part) : '';
  const matchable = (r) => !r.k && !r.ns;
  const stageText = (r) => r.y && r.y.length ? (r.y.length > 1 ? 'Years ' + (r.y.length > 2 ? r.y[0].slice(1) + ' to ' + r.y[r.y.length - 1].slice(1) : r.y.map((y) => y.slice(1)).join(' and ')) : 'Year ' + r.y[0].slice(1)) : (r.ks.includes('-') ? 'Key stages ' + r.ks.slice(2).replace('-', ' and ') : KSNum[r.ks] || r.ks);

  /* stemming, as in scripts/build_curriculum.py, to mark the words two statements share */
  const STOP = new Set(('a an and are as at be been being but by can do does for from has have how if in into is it its of on or so such than that the their them then there these they this those through to under up upon use used using was were what when where which while who whom why will with within without would may might must should also any all both each either more most other others own same some very e g eg i ie etc pupil pupils taught teach teaching include includes including key stage stages year years range ways way different appropriate increasingly simple simply various variety well often example examples relevant number one two three able ability begin beginning continue continuing developing develop develops understand understanding know knowing knowledge learn learning apply applying make making themselves we our you your his her about across after against along among around before behind below beneath beside between beyond during except near over since toward towards via whether yet just only not no nor too').split(' '));
  const SUF = [['isations', 'ise'], ['isation', 'ise'], ['izations', 'ise'], ['ization', 'ise'], ['ational', 'ate'], ['ations', 'ate'], ['ation', 'ate'], ['ising', 'ise'], ['izing', 'ise'], ['nesses', ''], ['ness', ''], ['ments', ''], ['ment', ''], ['ities', ''], ['ity', ''], ['ingly', ''], ['ings', ''], ['ing', ''], ['ied', 'y'], ['ies', 'y'], ['edly', ''], ['ed', ''], ['ly', ''], ['es', ''], ['s', ''], ['ical', 'ic'], ['al', ''], ['ive', ''], ['er', '']];
  function stem(w) {
    if (w.length <= 4) return w;
    for (const [s, r] of SUF) {
      if (w.endsWith(s) && w.length - s.length >= 4 && !(s === 's' && /(ss|us|is)$/.test(w))) { w = w.slice(0, w.length - s.length) + r; break; }
    }
    if (w.endsWith('e') && w.length > 5) w = w.slice(0, -1);
    return w;
  }
  const stems = (t) => new Set((t.toLowerCase().replace(/[’‘]/g, "'").replace(/'s\b/g, '').match(/[a-z0-9]+/g) || []).filter((w) => !STOP.has(w)).map(stem));
  function marked(t, other) {
    if (!other) return esc(t);
    const S = stems(other);
    return esc(t).replace(/[A-Za-z0-9]+/g, (w) => { const l = w.toLowerCase(); return !STOP.has(l) && S.has(stem(l)) ? '<mark>' + w + '</mark>' : w; });
  }


  /* accessibility: a colour pair that reaches 4.5:1 (mid shades are nudged darker or lighter), and charts named by their section heading */
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const readable = (bg) => { const ink = '#0B1A2E', dark = ratio(ink, bg) >= ratio('#ffffff', bg), fg = dark ? ink : '#ffffff'; let b = bg; for (let i = 0; i < 30 && ratio(fg, b) < 4.6; i++) b = mix(b, dark ? '#ffffff' : ink, 0.06); return {bg: b, fg}; };
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html.replace(/<br\s*\/?>/g, '. '); return d.textContent.replace(/\s+/g, ' ').trim(); };
  const nameChart = (host, s) => { const sec = host.closest('section'), h = sec && sec.querySelector('h2, h3'); if (h) { h.id = h.id || 'cc-h-' + Math.random().toString(36).slice(2, 8); s.setAttribute('aria-labelledby', h.id); } else s.setAttribute('aria-label', 'Chart'); };

  /* ---------- tooltip ---------- */
  const tip = $('cc-tip');
  function tipOn(e, html) { tip.innerHTML = html; tip.hidden = false; tipMove(e); }
  function tipMove(e) {
    const x = (e.touches ? e.touches[0].clientX : e.clientX), y = (e.touches ? e.touches[0].clientY : e.clientY);
    const w = tip.offsetWidth, h = tip.offsetHeight, W = innerWidth;
    tip.style.left = Math.max(8, Math.min(W - w - 8, x + 14)) + 'px';
    tip.style.top = (y + h + 24 > innerHeight ? y - h - 12 : y + 16) + 'px';
  }
  const tipOff = () => { tip.hidden = true; };
  function tipped(node, html, pick) {
    node.style.cursor = pick ? 'pointer' : 'default';
    if (pick) {
      node.setAttribute('tabindex', '0'); node.setAttribute('role', 'button'); node.setAttribute('aria-label', plain(html) + '. Lists the statements');
      queueMicrotask(() => { if (node.ownerSVGElement) node.ownerSVGElement.setAttribute('role', 'group'); });
      node.addEventListener('click', (e) => { e.stopPropagation(); tipOff(); pick(); });
      node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      html += '<br><i>Select to list the statements</i>';
    }
    node.addEventListener('mouseenter', (e) => tipOn(e, html));
    node.addEventListener('mousemove', tipMove);
    node.addEventListener('mouseleave', tipOff);
    node.addEventListener('touchstart', (e) => tipOn(e, html), {passive: true});
  }
  document.addEventListener('touchstart', (e) => { if (!e.target.closest('svg')) tipOff(); }, {passive: true});

  /* ---------- address ---------- */
  function stamp() {
    const q = new URLSearchParams();
    q.set('s', st.s); q.set('ks', st.ks); if (st.y) q.set('y', st.y); if (st.part) q.set('p', st.part);
    history.replaceState(null, '', location.pathname + '?' + q.toString()); packLink();
  }
  /* the subject pack, for one key stage at a time */
  function packLink() {
    let a = $('cc-pack'); const own = document.querySelector('.cc-hero .md-acts-own'); if (!a && !own) return;
    if (!a) { a = document.createElement('a'); a.id = 'cc-pack'; a.className = 'md-act'; a.textContent = 'Subject pack'; a.title = 'A4 pages for a subject meeting, to print or save as a PDF'; own.append(a); }
    a.href = `/curriculum/pack/?s=${st.s}&ks=${st.ks === 'all' ? 'KS3' : st.ks}`;
  }

  /* ---------- sections: one scrolling page, with a menu that travels and shows where you are ---------- */
  function sectionsNav() {
    const host = $('cc-tabs');
    TABS.forEach(([k, label]) => {
      const first = document.querySelector(`#cc-main section[data-tab="${k}"]`); if (!first) return;
      first.id = first.id || 'sec-' + k;
      const a = document.createElement('a'); a.href = '#sec-' + k; a.textContent = label; a.dataset.k = k;
      a.addEventListener('click', (e) => { e.preventDefault(); jump(k); });
      host.appendChild(a);
    });
    const c = document.createElement('a'); c.href = CONSULT; c.className = 'cc-consult-link'; c.target = '_blank'; c.rel = 'noopener';
    c.textContent = `Consultation closes ${CLOSES} \u2197`; host.appendChild(c);
    let tick = null;
    addEventListener('scroll', () => { if (tick) return; tick = requestAnimationFrame(() => { tick = null; spy(); }); }, {passive: true});
  }
  const navH = () => ($('cc-tabs').closest('nav').offsetHeight || 48);
  function jump(k) {
    const sec = document.querySelector(`#cc-main section[data-tab="${k}"]`); if (!sec) return;
    scrollTo({top: sec.getBoundingClientRect().top + scrollY - navH() - 8, behavior: 'smooth'});
  }
  function spy() {
    const off = navH() + 40;
    let cur = TABS[0][0];
    document.querySelectorAll('#cc-main section[data-tab]').forEach((x) => { if (!x.hidden && x.getBoundingClientRect().top - off <= 0) cur = x.dataset.tab; });
    document.querySelectorAll('#cc-tabs a[data-k]').forEach((a) => {
      const on = a.dataset.k === cur; if (a.classList.contains('on') === on) return;
      a.classList.toggle('on', on);
      if (on) { const p = a.parentNode; if (a.offsetLeft < p.scrollLeft || a.offsetLeft + a.offsetWidth > p.scrollLeft + p.clientWidth) p.scrollTo({left: a.offsetLeft - 16, behavior: 'smooth'}); }
    });
  }

  /* ---------- controls ---------- */
  function controls() {
    const sel = $('cc-subj');
    IDX.families.forEach((f) => {
      const o = document.createElement('option'); o.value = f.key; const p = f.present || KS;
      /* a subject without all four key stages says which it has, so a gap shows before it is chosen */
      o.textContent = f.name + (p.length < 4 ? ` (${p.length > 1 ? 'KS' + p[0].slice(2) + '–' + p[p.length - 1].slice(2) : p[0]} only)` : '');
      sel.appendChild(o);
    });
    sel.value = st.s;
    sel.addEventListener('change', () => { st.s = sel.value; st.lim = LIM; st.part = ''; drill(null); load().then(changed); });
    const seg = $('cc-ks');
    [['all', 'All'], ['KS1', 'KS1'], ['KS2', 'KS2'], ['KS3', 'KS3'], ['KS4', 'KS4']].forEach(([k, l]) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = l;
      b.addEventListener('click', () => { st.ks = k; st.y = ''; st.lim = LIM; drill(null); segSync(); partsSync(); stamp(); draw(); changed(); });
      seg.appendChild(b);
    });
    BANDS.slice(0, 4).forEach(([k, l]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ax-chip'; b.dataset.b = k; b.setAttribute('aria-pressed', 'true');
      b.innerHTML = `<span class="cc-sw ${k}"></span>${l}<span class="cc-n" data-n="${k}"></span>`;
      b.addEventListener('click', () => { st.show[k] = !st.show[k]; b.setAttribute('aria-pressed', st.show[k]); st.lim = LIM; drawSide(); });
      $('cc-chips').appendChild(b);
    });
    $('cc-strand').addEventListener('change', (e) => { st.strand = e.target.value; st.lim = LIM; drawSide(); });
    let t = null;
    $('cc-q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value.trim(); st.lim = LIM; drawSide(); }, 160); });
    $('cc-vol-m').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; st.vm = b.dataset.m; $('cc-vol-m').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawVolume(); });
    let rt = null; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(draw, 150); });
  }
  function changed() {
    // a new subject, part or key stage redraws the whole page: go back to its start and mark the change
    const top = $('cc-main').getBoundingClientRect().top + scrollY - navH() - 8;
    if (scrollY > top) scrollTo({top, behavior: 'smooth'});
    const h = $('cc-h1'); h.classList.remove('cc-flash'); void h.offsetWidth; h.classList.add('cc-flash');
  }
  function partsSync() {
    const host = $('cc-part'), field = host.closest('.ax-field');
    const parts = D.draft_subjects.length > 1 ? D.draft_subjects : [];
    field.hidden = !parts.length;
    if (!parts.includes(st.part)) st.part = '';
    host.innerHTML = '';
    /* a part of the draft with nothing at the chosen key stage (drama outside key stage 3) is marked, not hidden */
    const at = (k) => st.ks === 'all' || D.d.some((r) => (r.sj || [D.draft_subjects[0]]).includes(k) && r._k.includes(st.ks));
    if (st.part && !at(st.part)) st.part = '';
    [''].concat(parts).forEach((k) => {
      const b = document.createElement('button'); b.type = 'button'; const name = k ? (D.draft_names[k] || k) : 'All';
      const none = k && !at(k);
      b.innerHTML = esc(name) + (none ? '<small>none here</small>' : ''); b.disabled = !!none;
      b.setAttribute('aria-pressed', st.part === k);
      b.addEventListener('click', () => { st.part = k; drill(null); partsSync(); stamp(); draw(); changed(); });
      host.appendChild(b);
    });
  }
  function segSync() {
    const present = D ? D.present : KS;
    if (st.ks !== 'all' && !present.includes(st.ks)) st.ks = present.includes('KS3') ? 'KS3' : present[0];
    /* every gap is labelled on the button itself and said once in words under the selector */
    const has = (v, k) => !!D && D[v].some((r) => r._k.includes(k));
    const none = [], draftOnly = [], todayOnly = [];
    $('cc-ks').querySelectorAll('button').forEach((b) => {
      const k = b.dataset.k; let tag = '', why = '';
      if (k !== 'all') {
        const d = has('d', k), c = has('c', k);
        if (!present.includes(k) || (D && !d && !c)) { tag = 'none'; why = 'in neither curriculum'; none.push(k); }
        else if (D && !c) { tag = 'draft only'; why = 'in the draft only'; draftOnly.push(k); }
        else if (D && !d) { tag = 'today only'; why = 'not in the draft'; todayOnly.push(k); }
      }
      b.disabled = tag === 'none'; b.setAttribute('aria-pressed', k === st.ks);
      b.innerHTML = esc(b.dataset.k === 'all' ? 'All' : k) + (tag ? `<small>${tag}</small>` : '');
      b.title = why ? `${subjName()} at ${KSN[k]}: ${why}` : '';
    });
    const list = (ks) => ks.map((k) => k.slice(2)).join(ks.length > 2 ? ', ' : ' or ').replace(/, (\d)$/, ' or $1');
    const and = (ks) => list(ks).replace(' or ', ' and ');
    const lines = [];
    if (none.length) lines.push(`${subjName()} has no key stage ${list(none)} in either curriculum.`);
    if (draftOnly.length) lines.push(draftOnly.length === 4
      ? `${subjName()} is in the draft only: today’s national curriculum has no programme of study for it.`
      : `Key stage${draftOnly.length > 1 ? 's' : ''} ${and(draftOnly)}: in the draft only, with no programme of study today.`);
    if (todayOnly.length) lines.push(`Key stage${todayOnly.length > 1 ? 's' : ''} ${and(todayOnly)}: today only, not in the draft.`);
    const note = $('cc-ks-note'); note.textContent = lines.join(' '); note.hidden = !lines.length;
    yrSync();
  }
  function yrSync() {
    const host = $('cc-yr'), field = host.closest('.ax-field'), ys = hasYears() ? YEARS[st.ks] || [] : [];
    /* at key stages 1 and 2, a subject with no year-by-year content says so where the Year buttons would be */
    const noYears = !hasYears() && !!YEARS[st.ks];
    $('cc-yr-note').hidden = !noYears;
    field.hidden = !ys.length && !noYears; host.hidden = noYears;
    if (noYears) { host.innerHTML = ''; st.y = ''; return; }
    if (!ys.includes(st.y)) st.y = '';
    host.innerHTML = '';
    [''].concat(ys).forEach((y) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = y ? y.slice(1) : 'All';
      b.setAttribute('aria-label', y ? 'Year ' + y.slice(1) : 'All years of ' + KSN[st.ks]);
      b.setAttribute('aria-pressed', st.y === y);
      b.addEventListener('click', () => { st.y = y; st.lim = LIM; drill(null); yrSync(); stamp(); draw(); changed(); });
      host.appendChild(b);
    });
  }

  /* ---------- loading ---------- */
  async function getJSON(u) { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }
  async function load() {
    if (!IDX.families.some((f) => f.key === st.s)) st.s = 'english';
    $('cc-subj').value = st.s;
    D = cache[st.s] || (cache[st.s] = await getJSON(`/curriculum/data/${st.s}.json`));
    byId = {};
    D.d.forEach((r) => { r._v = 'd'; r._k = ksl(r); byId[r.id] = r; });
    D.c.forEach((r) => { r._v = 'c'; r._k = ksl(r); byId[r.id] = r; });
    segSync(); partsSync(); stamp(); draw();
  }

  /* ---------- figures for the chosen stage ---------- */
  function figures() {
    const d = D.d.filter((r) => matchable(r) && inKS(r) && partD(r)), c = D.c.filter((r) => inKS(r) && partC(r));
    const cnt = (rows) => { const o = {kept: 0, reworked: 0, related: 0, new: 0, gone: 0}; rows.forEach((r) => { o[r.b] = (o[r.b] || 0) + 1; }); return o; };
    const sum = (rows) => rows.reduce((a, r) => a + (r.t.match(/[A-Za-z0-9']+/g) || []).length, 0);
    const dc = cnt(d), cc = cnt(c);
    const a = d.length ? (dc.kept + dc.reworked) / d.length : 0, b = c.length ? (cc.kept + cc.reworked) / c.length : 0;
    const idx = d.length && c.length && a + b ? 200 * a * b / (a + b) : null;      // as the build computes it: harmonic mean of the two shares
    return {d, c, dc, cc, dw: sum(d), cw: sum(c), idx, hasCur: D.cur_subjects.length > 0};
  }

  /* ---------- draw ---------- */
  function draw() {
    if (!D) return;
    document.documentElement.classList.add('cc-ready');
    const F = figures();
    hero(F);
    drawOverview(F); drawSide(); drawProgression(); drawStrands(); drawPlay(); drawAll(); drawMethod();
    tools();
  }

  function hero(F) {
    const share = F.d.length ? pc(F.dc.kept + F.dc.reworked, F.d.length) : 0;
    let h;
    if (!F.hasCur) h = `${subjName()} has no programme of study in today’s national curriculum: all ${n0(F.d.length)} of the draft’s statements ${atStage()} are new to it`;
    else if (!F.c.length) h = `${subjName()} has no ${ksLabel()} in today’s curriculum: the draft adds ${n0(F.d.length)} statements there`;
    else if (!F.d.length) h = `The draft has no ${subjIn()} ${atStage()}`;
    else h = `${Math.round(share)}% of the draft’s ${st.part ? (partName() === 'English' ? 'English' : partName().toLowerCase()) : subjIn()} ${atStage()} carries over or reworks today’s curriculum`;
    $('cc-h1').textContent = h;
    // the draft's own page for this subject and stage: key stages 3 and 4 are ks3 and ks4; primary subjects set out
    // by year use year1, year3&4 and so on, the rest ks1 and ks2 (the pattern nationalcurriculum.uk uses)
    const slug = st.part || D.draft_subjects[0];
    let path = 'overview';
    if (slug.startsWith('relationships')) path = st.ks === 'all' ? 'overview' : (st.ks === 'KS1' || st.ks === 'KS2') ? 'primary' : 'secondary';
    else if (st.ks === 'KS3' || st.ks === 'KS4') path = st.ks.toLowerCase();
    else if (st.ks !== 'all') {
      const y = D.d.find((r) => (r.sj || [D.draft_subjects[0]]).includes(slug) && r._k.includes(st.ks) && r.y && r.y.length && (!st.y || r.y.includes(st.y)));
      path = y ? 'year' + y.y.map((v) => v.slice(1)).join('&') : st.ks.toLowerCase();
    }
    // the parts of the DfE's form: food and nutrition has its own, sciences and drama do not; relationships education has none
    $('cc-plan').href = '/curriculum/respond/' + (slug.startsWith('relationships') || D.key === 'rshe' ? '' : `?p=${slug === 'food-and-nutrition' ? slug : D.key}${st.ks === 'all' ? '' : '&ks=' + st.ks}`);
    const link = $('cc-draft-link');
    link.href = `https://nationalcurriculum.uk/subjects/${slug}/by-keystage/${path}`;
    link.textContent = `Read ${st.part ? partName().toLowerCase().replace('english', 'English') : subjIn()} in the draft ↗`;
    document.title = `${subjName()}, ${ksLabel()} · Curriculum Explorer · mrkdltn.com`;
  }

  /* ---------- overview ---------- */
  function drawOverview(F) {
    const {d, c, dc, cc} = F;
    $('cc-ov-kick').textContent = `${subjName()}${st.part ? ' · ' + partName() : ''} · ${stageNum()}`;
    const ratio = F.cw ? F.dw / F.cw : null;
    $('cc-ov-h').textContent = !F.hasCur || !c.length ? `The draft sets out ${n0(d.length)} statements here, with nothing to compare in today’s curriculum`
      : ratio > 1.15 ? `The draft is longer: ${n0(F.dw)} words against ${n0(F.cw)} now, ${ratio.toFixed(1)} times as many`
      : ratio < 0.87 ? `The draft is shorter: ${n0(F.dw)} words against ${n0(F.cw)} now`
      : `The draft is about the same length: ${n0(F.dw)} words against ${n0(F.cw)} now`;
    const k = (label, v, dsc, cls) => `<div class="ax-kpi ${cls || ''}"><div class="k">${label}</div><div class="v">${v}</div><div class="d">${dsc}</div></div>`;
    $('cc-kpis').innerHTML = (F.hasCur && c.length ? k('Shared content', F.idx == null ? '–' : Math.round(F.idx), 'of 100; both ways', 'me') : '')
      + k('Statements in the draft', n0(d.length), F.hasCur ? `${n0(c.length)} now` : 'none now')
      + k('Words in the draft', n0(F.dw), F.hasCur ? `${n0(F.cw)} now` : 'none now')
      + k('New in the draft', pct(dc.new, d.length), `${n0(dc.new)} statements with no counterpart`)
      + (F.hasCur && c.length ? k('No close match found', pct(cc.gone, c.length), `${n0(cc.gone)} of today’s statements${handNote() ? '. ' + handNote() : ''}`) : '');
    $('cc-ov-read').innerHTML = !F.hasCur ? `Relationships, sex and health education is not part of the current national curriculum’s programmes of study; it is taught under separate statutory guidance, which this tool does not compare. The draft brings it into the national curriculum, so every statement here counts as new to it.`
      : !c.length ? `Today’s curriculum has no ${subjIn()} ${atStage()}, so everything the draft sets out there is new to the national curriculum.`
      : `Of the draft’s <b>${n0(d.length)}</b> statements, <b>${n0(dc.kept)}</b> carry over the current curriculum closely, <b>${n0(dc.reworked)}</b> rework it, <b>${n0(dc.related)}</b> share only a theme with something in it and <b>${n0(dc.new)}</b> are new. Of today’s <b>${n0(c.length)}</b> statements, <b>${n0(cc.kept + cc.reworked)}</b> have a counterpart in the draft and for <b>${n0(cc.gone)}</b> no close match was found.`;
    takeaways(F);
    drawMix(F);
    $('cc-words').closest('section').hidden = !F.hasCur;
    if (F.hasCur) drawWords();
  }

  function strandCounts(rows, band) {
    const m = new Map(); rows.forEach((r) => { if (band && r.b !== band) return; m.set(r.st, (m.get(r.st) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }
  function moves() {
    const out = [];
    D.d.forEach((r) => {
      if (!matchable(r) || !partD(r) || !(r.b === 'kept' || r.b === 'reworked') || !r.m) return;
      const o = byId[r.m]; if (!o) return;
      const from = o._k[0], to = r._k[0];
      out.push({r, o, from, to, dir: KS.indexOf(to) - KS.indexOf(from)});
    });
    return out;
  }

  function takeaways(F) {
    const {d, c, dc, cc} = F, L = [];
    if (!F.hasCur || !c.length) {
      const top = strandCounts(d).slice(0, 3);
      const ns = strandCounts(d).length;
      L.push(`The draft sets out <b>${n0(d.length)}</b> statements in <b>${n0(ns)}</b> strand${ns === 1 ? '' : 's'} here: ${top.map(([s, n]) => `${lc(s)} (${n0(n)})`).join(ns > 3 ? ', ' : ' and ')}${ns > 3 ? ', and others' : ''}.`);
    } else {
      const ratio = F.cw ? F.dw / F.cw : 1;
      L.push(`<b>Length.</b> The draft has <b>${n0(d.length)}</b> statements and <b>${n0(F.dw)}</b> words here, against <b>${n0(c.length)}</b> and <b>${n0(F.cw)}</b> in today’s curriculum${ratio > 1.15 ? `: it says more, at ${ratio.toFixed(1)} times the length` : ratio < 0.87 ? ': it says less' : ''}. Part of the difference is form: the draft breaks content into finer statements.`);
      const cp = dc.kept + dc.reworked;
      L.push(`<b>Continuity.</b> ${pct(cp, d.length)} of the draft’s statements (${n0(cp)}) carry over or rework a statement of today’s curriculum; ${pct(dc.related, d.length)} share only a theme with one; ${pct(dc.new, d.length)} are new.${checkRate('new/d') != null ? ` The tool errs on the side of “new”: in a hand check, about ${checkRate('new/d')}% of statements it called new had a counterpart a teacher would recognise.` : ''}`);
      const nw = strandCounts(d, 'new');
      if (dc.new) L.push(`<b>Where the new content is.</b> ${nw.slice(0, 3).map(([s, n]) => `${cap(s)} (${n0(n)} of ${n0(d.filter((r) => r.st === s).length)})`).join('; ')}${nw.length > 3 ? `, and ${words(nw.length - 3)} other strand${nw.length - 3 > 1 ? 's' : ''}` : ''}.`);
      const gw = strandCounts(c, 'gone');
      L.push(cc.gone ? `<b>No close match.</b> For ${n0(cc.gone)} of today’s ${n0(c.length)} statements the tool found no close match in the draft${gw.length ? `, most in ${lc(gw[0][0])}` : ''}. ${handNote() ? `That does not mean they were dropped. ${handNote()}.` : ''} ${cc.related ? `A further ${n0(cc.related)} have only a loosely related statement there.` : ''}`
        : `<b>No close match.</b> Every one of today’s ${n0(c.length)} statements has at least a related statement in the draft${cc.related ? `, though ${n0(cc.related)} only loosely` : ''}.`);
      const mv = moves().filter((m) => st.ks === 'all' || m.to === st.ks || m.from === st.ks);
      const later = mv.filter((m) => m.dir > 0), earlier = mv.filter((m) => m.dir < 0);
      if (later.length || earlier.length) {
        const intoHere = st.ks === 'all' ? '' : ` In the draft’s ${KSN[st.ks]}, ${n0(mv.filter((m) => m.to === st.ks && m.dir !== 0).length)} have their counterpart at another stage today; ${n0(mv.filter((m) => m.from === st.ks && m.dir !== 0).length)} of today’s ${KSN[st.ks]} statements have theirs at another stage in the draft.`;
        L.push(`<b>Timing.</b> Of the draft statements touching ${st.ks === 'all' ? 'any key stage' : KSN[st.ks]} that have a counterpart today, ${n0(later.length)} sit${later.length === 1 ? 's' : ''} at a later key stage than that counterpart and ${n0(earlier.length)} at an earlier one.${intoHere} Some of these are the draft returning to earlier content, not moving it.`);
      }
      const W = wordsFor();
      if ((W.rose || []).length || (W.fell || []).length) L.push(`<b>Vocabulary${W.all && st.ks !== 'all' ? ', across all key stages' : ''}.</b> ${W.rose.length ? `Used more in the draft: <i>${W.rose.slice(0, 6).map((x) => esc(x.w)).join(', ')}</i>.` : ''} ${W.fell.length ? `Used less: <i>${W.fell.slice(0, 6).map((x) => esc(x.w)).join(', ')}</i>.` : ''}`);
      if (st.ks !== 'all') {
        const pd = (D.prog.d || []).find((x) => x.ks === st.ks), pcur = (D.prog.c || []).find((x) => x.ks === st.ks);
        if (pd && pcur && pd.build != null && pcur.build != null) {
          const gap = pd.build - pcur.build;
          L.push(`<b>Progression.</b> ${cap(KSN[st.ks])} in the draft ${Math.abs(gap) < 3 ? 'builds on the key stage before about as closely as now' : gap > 0 ? 'builds more closely on the key stage before than now' : 'builds less closely on the key stage before than now'} (${Math.round(pd.build)} against ${Math.round(pcur.build)} on a 0 to 100 scale); ${pd.fresh != null ? `${Math.round(pd.fresh)}% of its statements are fresh to the subject at this stage, against ${Math.round(pcur.fresh)}% now` : ''}.`);
        }
      }
    }
    $('cc-take').innerHTML = L.map((x) => `<li>${x}</li>`).join('');
    notes();
  }

  const READINGS = false;
  async function notes() {
    const host = $('cc-notes'); host.innerHTML = ''; host.hidden = true;
    /* hand-written readings are held back until Mark approves them (3 Dec 2026); drafts in data/raw/curriculum/notes_draft.json */
    if (!READINGS) return;
    if (!cache.notes) cache.notes = getJSON('/curriculum/data/notes.json').catch(() => null);
    const N = await cache.notes;
    const n = N && N[st.s]; if (!n) return;
    const parts = (n.all || []).concat((n[st.ks] || []));
    if (!parts.length) return;
    host.hidden = false;
    host.innerHTML = `<h3>${esc(n.title || 'A reading')}</h3>` + parts.map((p) => `<p>${p}</p>`).join('') + (n.by ? `<p class="cc-by">${esc(n.by)}</p>` : '');
  }

  function keyHTML(list) { return list.map((k) => `<span><i class="cc-sw ${k}"></i>${BL[k]}</span>`).join(''); }

  function drawMix(F) {
    const host = $('cc-mix'), W = width(host), H = 118, L = 0, bw = W - L;
    const s = svg(host, W, H);
    const rows = [['The draft', F.d.length, ['kept', 'reworked', 'related', 'new'], F.dc], ['Today', F.c.length, ['kept', 'reworked', 'related', 'gone'], F.cc]];
    rows.forEach(([lab, n, keys, cnt], i) => {
      const y = i * 58;
      text(s, 0, y + 13, `${lab} · ${n0(n)} statements`, {class: 'ink', 'font-weight': 600});
      let x = L;
      if (!n) { text(s, 0, y + 40, 'No statements at this stage', {}); return; }
      keys.forEach((k) => {
        const v = cnt[k] || 0; if (!v) return;
        const w = bw * v / n;
        const r = el('rect', {x, y: y + 22, width: Math.max(w - 1, 1), height: 26, fill: COL[k], stroke: k === 'gone' ? '#8A96A8' : 'none'}, s);
        tipped(r, `<b>${BL[k]}</b><br>${n0(v)} of ${n0(n)} (${pct(v, n)})`, () => drill('cc-mix', `${lab === 'Today' ? 'Today’s statements' : 'Draft statements'}: ${lc(BL[k])}`, (i ? F.c : F.d).filter((x) => x.b === k)));
        if (w > 34) text(s, x + 6, y + 40, pct(v, n), {fill: k === 'related' || k === 'gone' || k === 'new' ? '#0B1A2E' : '#fff', style: 'fill:' + (k === 'related' || k === 'gone' || k === 'new' ? '#0B1A2E' : '#fff'), 'font-weight': 600});
        x += w;
      });
    });
    $('cc-key').innerHTML = keyHTML(['kept', 'reworked', 'related', 'new', 'gone']);
    X.put('cc-mix', F.d.length + F.c.length ? () => ({cols: [{t: 'Match'}, cnt('Draft statements'), pcol('Share of the draft'), cnt('Today’s statements'), pcol('Share of today’s')],
      rows: BANDS.map(([k, l]) => { const d = k === 'gone' || !F.d.length ? null : F.dc[k], c = k === 'new' || !F.c.length ? null : F.cc[k]; return {cells: [l, d, d == null ? null : share(d, F.d.length), c, c == null ? null : share(c, F.c.length)]}; })
        .concat({me: true, cells: ['All statements', F.d.length, null, F.c.length, null]}), note: '“New” applies only to the draft, and “No close match found” only to today’s curriculum.'}) : null);
    const cp = F.dc.kept + F.dc.reworked;
    $('cc-mix-h').textContent = !F.c.length ? 'Everything here is new to the national curriculum'
      : `${cap(words(Math.round(cp / Math.max(F.d.length, 1) * 10)))} in ten of the draft’s statements have a counterpart today; ${pct(F.cc.kept + F.cc.reworked, F.c.length)} of today’s have one in the draft`;
  }

  function drawWords() {
    const W = wordsFor();
    const scope = W.all && st.ks !== 'all' ? ' (all key stages)' : '';
    const max = Math.max(1, ...W.rose.map((x) => Math.abs(x.z)), ...W.fell.map((x) => Math.abs(x.z)));
    const list = (arr, cls) => arr.length ? `<ul class="cc-wl ${cls}">${arr.map((x) => `<li><button type="button" class="w cc-wbtn" data-w="${esc(x.w)}">${esc(x.w)}</button><span><span class="bar" style="display:block;width:${Math.round(100 * Math.abs(x.z) / max)}%"></span></span><span class="c">${n0(x.d)} · ${n0(x.c)}</span></li>`).join('')}</ul>` : '<p class="cc-empty">No word stands out.</p>';
    $('cc-words').innerHTML = `<div><h3>More in the draft${scope}</h3>${list(W.rose, 'rose')}</div><div><h3>Less in the draft</h3>${list(W.fell, 'fell')}</div>`;
    $('cc-words-h').textContent = !D.cur_subjects.length ? 'Nothing to compare with today’s curriculum'
      : W.rose.length ? `The draft leans on “${W.rose[0].w}”${W.rose[1] ? ` and “${W.rose[1].w}”` : ''}${W.fell.length ? `; today’s curriculum on “${W.fell[0].w}”` : ''}`
      : W.fell.length ? `Today’s curriculum leans on “${W.fell[0].w}”${W.fell[1] ? ` and “${W.fell[1].w}”` : ''} more than the draft does` : 'No word’s use differs clearly between the two';
    $('cc-words').querySelectorAll('.cc-wbtn').forEach((b) => b.addEventListener('click', () => {
      const F = figures(), w = stem(b.dataset.w.toLowerCase());
      const has = (r) => stems(r.t).has(w);
      drill('cc-words', `Statements using “${b.dataset.w}”`, F.d.filter(has).concat(F.c.filter(has)));
    }));
    const rowsW = [...W.rose.map((x) => [x, 'More']), ...W.fell.map((x) => [x, 'Less'])];
    X.put('cc-words', rowsW.length ? () => ({cols: [{t: 'Word'}, {t: 'Use in the draft'}, cnt('Times in the draft'), cnt('Times today')], rows: rowsW.map(([x, l]) => ({cells: [x.w, l, x.d, x.c]})),
      note: `Clearest differences first${scope}. More and less are judged against the length of each text, not by the two counts alone.`}) : null);
    const note = document.querySelector('#cc-words + .cc-wnote'); if (!note) { const p = document.createElement('p'); p.className = 'ax-sub cc-wnote'; p.style.marginTop = '12px'; $('cc-words').after(p); }
    document.querySelector('.cc-wnote').textContent = (W.all && st.ks !== 'all' ? `One key stage has too little text for clear differences, so these words are for ${subjIn()} at all key stages. ` : '') + 'Figures after each word: times used in the draft · in today’s curriculum. Common words such as “pupils” and “including” are set aside, and endings are trimmed, so “writing” and “writes” count together.';
  }

  // the two lists of words drawn as one chart, for the image only
  function wordsImage(fig) {
    const W = wordsFor(), w = 760, cw = 360, rh = 26, host = document.createElement('div'); host.className = 'cc-chart cc-offstage'; fig.append(host);
    const s = svg(host, w, 30 + rh * Math.max(W.rose.length, W.fell.length, 1)), max = Math.max(1, ...W.rose.concat(W.fell).map((x) => Math.abs(x.z)));
    [[W.rose, 'More in the draft', COL.new], [W.fell, 'Less in the draft', COL.reworked]].forEach(([list, head, col], i) => {
      const L = i * (w - cw); text(s, L, 14, head, {class: 'ink', 'font-weight': 600}); text(s, L + cw, 14, 'draft · today', {'text-anchor': 'end'});
      list.forEach((x, j) => { const y = 30 + j * rh; text(s, L, y + 14, x.w, {class: 'ink'}); el('rect', {x: L + 120, y: y + 4, width: 140 * Math.abs(x.z) / max, height: 12, fill: col}, s); text(s, L + cw, y + 14, `${n0(x.d)} · ${n0(x.c)}`, {'text-anchor': 'end'}); });
    });
    return host;
  }

  function wordsFor() {
    const K = st.ks !== 'all' && D.words_ks && D.words_ks[st.ks];
    return K && K.rose.length + K.fell.length >= 4 ? K : {rose: D.rose, fell: D.fell, all: true};
  }

  /* ---------- side by side ---------- */
  function orderRows(rows) {
    // a parent statement first, then its sub-statements, keeping the published order otherwise
    const ids = new Set(rows.map((r) => r.id)), kids = new Map(), out = [];
    rows.forEach((r) => { if (r.p && ids.has(r.p)) { if (!kids.has(r.p)) kids.set(r.p, []); kids.get(r.p).push(r); } });
    rows.forEach((r) => { if (r.p && ids.has(r.p)) return; out.push(r); (kids.get(r.id) || []).forEach((k) => out.push(k)); });
    return out;
  }
  function members(r) {
    // a set or group match: every statement of the other curriculum it draws on
    if (r.set) return r.set.map((id) => byId[id]).filter(Boolean);
    if (r.g && byId[r.m]) { const h = byId[r.m]; return [h].concat((h._v === 'c' ? D.c : D.d).filter((x) => x.p === h.id)); }
    return null;
  }
  function setHTML(r, list) {
    return `<div class="cc-cur cc-set"><span class="cc-setl">Spread across ${words(list.length)} statements together:</span><ul>${list.map((o) => `<li>${marked(o.t, r.t)}<span class="cc-meta">${esc(stageText(o))}${o.st && o.st !== '(general)' ? ' · ' + esc(o.st) : ''}</span></li>`).join('')}</ul></div>`;
  }
  function row(r, o, opts) {
    const b = opts.band, list = members(r);
    const cur = list ? setHTML(r, list) : o ? `<div class="cc-cur${opts.weak ? ' none' : ''}">${opts.weak ? 'Closest: ' : ''}${marked(o.t, r.t)}<span class="cc-meta">${esc(stageText(o))}${o.st && o.st !== '(general)' ? ' · ' + esc(o.st) : ''}</span></div>` : '<div class="cc-cur none">No counterpart</div>';
    const dr = `<div class="cc-dr">${list ? marked(r.t, list.map((x) => x.t).join(' ')) : o ? marked(r.t, o.t) : esc(r.t)}${r.hi ? '<span class="cc-hi">Higher-attaining pupils</span>' : ''}<span class="cc-meta">${esc(stageText(r))}${r.sj && D.draft_subjects.length > 1 ? ' · ' + r.sj.map((s) => esc(D.draft_names[s] || s)).join(', ') : ''}</span></div>`;
    const mid = `<div class="cc-mid"><span class="cc-badge"><i class="cc-sw ${b}"></i>${BL[b]}${list ? ' (set)' : ''}</span>${o ? `<span class="cc-sc" title="Meaning and wording similarity, 0 to 1">meaning ${r.s.toFixed(2)} · words ${r.x.toFixed(2)}</span>` : ''}</div>`;
    return `<div class="cc-row${r.p ? ' sub' : ''}">${opts.flip ? dr + mid + cur : cur + mid + dr}</div>`;
  }
  function drawSide() {
    if (!D) return;
    const F = figures(), q = st.q.toLowerCase();
    document.querySelectorAll('#cc-chips [data-n]').forEach((s) => { const k = s.dataset.n; s.textContent = ' ' + n0(F.dc[k] || 0); });
    const sel = $('cc-strand'), strands = [...new Set(F.d.map((r) => r.st))];
    if (sel.dataset.sig !== strands.join('|')) {
      sel.dataset.sig = strands.join('|');
      sel.innerHTML = '<option value="">All strands</option>' + strands.map((x) => `<option>${esc(x)}</option>`).join('');
      if (!strands.includes(st.strand)) st.strand = '';
      sel.value = st.strand || '';
    }
    let rows = F.d.filter((r) => st.show[r.b] && (!st.strand || r.st === st.strand));
    if (q) rows = rows.filter((r) => r.t.toLowerCase().includes(q) || (r.m && byId[r.m] && byId[r.m].t.toLowerCase().includes(q)) || (r.st || '').toLowerCase().includes(q));
    const sjo = (r) => r.sj ? D.draft_subjects.indexOf(r.sj[0]) : 0;
    rows = orderRows(rows.map((r, i) => [r, i]).sort((a, b) => sjo(a[0]) - sjo(b[0]) || a[1] - b[1]).map((x) => x[0]));
    st._side = rows;
    X.put('cc-sbs');
    const shown = rows.slice(0, st.lim);
    $('cc-count').textContent = rows.length ? `${n0(rows.length)} statement${rows.length === 1 ? '' : 's'} of the draft${rows.length > shown.length ? `; showing the first ${n0(shown.length)}` : ''}` : 'No statement matches these choices.';
    let html = '', lastSt = null, lastSs = null;
    const head = '<div class="cc-head" aria-hidden="true"><span>Today’s curriculum</span><span style="text-align:center">Match</span><span>The draft</span></div>';
    shown.forEach((r) => {
      if (r.st !== lastSt) {
        const all = F.d.filter((x) => x.st === r.st).length;
        html += `<h3 class="cc-strand">${esc(r.st)}<small>${n0(all)} statement${all === 1 ? '' : 's'} in the draft${D.draft_subjects.length > 1 && r.sj ? ' · ' + esc(D.draft_names[r.sj[0]] || '') : ''}</small></h3>` + head;
        lastSt = r.st; lastSs = null;
      }
      if (r.ss && r.ss !== lastSs) { html += `<p class="cc-sub">${esc(r.ss)}</p>`; lastSs = r.ss; }
      const o = r.m ? byId[r.m] : null;
      html += row(r, o, {band: r.b, weak: r.b === 'related' || r.b === 'new'});
    });
    if (rows.length > shown.length) html += `<div class="cc-more"><button type="button" class="cc-btn" id="cc-more">Show ${n0(Math.min(LIM * 3 / 2, rows.length - shown.length))} more</button></div>`;
    $('cc-sbs').innerHTML = html;
    const more = $('cc-more'); if (more) more.addEventListener('click', () => { st.lim += LIM * 3 / 2; drawSide(); });
    $('cc-sbs-h').textContent = !F.c.length ? `All ${n0(F.d.length)} statements, with nothing in today’s curriculum to set them against`
      : `${n0(F.dc.kept)} statements carry over closely, ${n0(F.dc.reworked)} are reworked and ${n0(F.dc.new)} are new`;
    // what the draft leaves out
    const gone = st._gone = orderRows(F.c.filter((r) => r.b === 'gone')); X.put('cc-gone');
    $('cc-gone-h').textContent = !F.c.length ? 'Nothing to compare at this stage'
      : gone.length ? `No close match was found for ${n0(gone.length)} of today’s ${n0(F.c.length)} statements` : `Every one of today’s ${n0(F.c.length)} statements has something close in the draft`;
    $('cc-gone').innerHTML = gone.length ? '<div class="cc-head" aria-hidden="true"><span>Today’s curriculum</span><span style="text-align:center">Match</span><span>Closest in the draft</span></div>'
      + gone.map((r) => { const o = r.m ? byId[r.m] : null; return `<div class="cc-row"><div class="cc-cur">${o ? marked(r.t, o.t) : esc(r.t)}<span class="cc-meta">${esc(stageText(r))}${r.st && r.st !== '(general)' ? ' · ' + esc(r.st) : ''}</span></div><div class="cc-mid"><span class="cc-badge"><i class="cc-sw gone"></i>${BL.gone}</span>${o ? `<span class="cc-sc">meaning ${r.s.toFixed(2)} · words ${r.x.toFixed(2)}</span>` : ''}</div><div class="cc-dr cc-cur none">${o ? 'Closest: ' + marked(o.t, r.t) + `<span class="cc-meta">${esc(stageText(o))}</span>` : 'No close match found'}</div></div>`; }).join('') : '';
    // aims
    const A = D.aims || {d: [], c: []};
    $('cc-aims-h').textContent = !A.c.length ? `The draft sets ${words(A.d.length)} aims for ${subjIn()}` : `${cap(words(A.d.filter((a) => a.b === 'kept' || a.b === 'reworked').length))} of the draft’s ${words(A.d.length)} aims carry over or rework one of today’s ${words(A.c.length)}`;
    $('cc-aims').className = 'cc-aims';
    $('cc-aims').innerHTML = '<div class="cc-head" aria-hidden="true"><span>Today’s aims</span><span style="text-align:center">Match</span><span>The draft’s aims</span></div>'
      + A.d.map((a) => { const o = a.m != null && A.c[a.m]; const weak = a.b === 'related' || a.b === 'new'; return `<div class="cc-row"><div class="cc-cur${weak || !o ? ' none' : ''}">${o ? (weak ? 'Closest: ' : '') + marked(o.t, a.t) : 'No aim today'}</div><div class="cc-mid"><span class="cc-badge"><i class="cc-sw ${a.b}"></i>${BL[a.b]}</span></div><div class="cc-dr">${o ? marked(a.t, o.t) : esc(a.t)}</div></div>`; }).join('')
      + A.c.filter((a, j) => a.b === 'gone').map((a) => `<div class="cc-row"><div class="cc-cur">${esc(a.t)}</div><div class="cc-mid"><span class="cc-badge"><i class="cc-sw gone"></i>${BL.gone}</span></div><div class="cc-dr cc-cur none">No close aim in the draft</div></div>`).join('');
  }

  /* ---------- progression ---------- */
  function drawProgression() { drawVolume(); drawMatrix(); drawYears(); drawBuild(); }

  function drawVolume() {
    const host = $('cc-vol'), W = width(host), present = D.present, m = st.vm;
    const wc = (rows) => rows.reduce((a, r) => a + (m === 'n' ? 1 : (r.t.match(/[A-Za-z0-9']+/g) || []).length), 0);
    const val = (side, k) => wc((side === 'd' ? D.d.filter((x) => matchable(x) && partD(x)) : D.c.filter(partC)).filter((x) => x._k.includes(k)));
    const max = Math.max(1, ...present.map((k) => Math.max(val('d', k), val('c', k))));
    const H = 240, B = 30, T = 14, L = 46, gw = (W - L) / present.length, bw = Math.min(46, gw / 3.2);
    const s = svg(host, W, H);
    const y = (v) => T + (H - B - T) * (1 - v / max);
    const ticks = niceTicks(max);
    ticks.forEach((t) => { el('line', {x1: L, x2: W, y1: y(t), y2: y(t), stroke: '#EEF1F5'}, s); text(s, L - 8, y(t) + 4, n0(t), {'text-anchor': 'end'}); });
    present.forEach((k, i) => {
      const cx = L + gw * i + gw / 2;
      [['c', COL.cur, -1], ['d', COL.dr, 1]].forEach(([side, col, dir]) => {
        const v = val(side, k), x = cx + (dir < 0 ? -bw - 3 : 3);
        const r = el('rect', {x, y: y(v), width: bw, height: Math.max(0, H - B - y(v)), fill: col}, s);
        tipped(r, `<b>${KSNum[k]}, ${side === 'd' ? 'the draft' : 'today'}</b><br>${n0(v)} ${m === 'n' ? 'statements' : 'words'}`, () => drill('cc-vol', `${KSNum[k]}, ${side === 'd' ? 'the draft' : 'today’s curriculum'}`, (side === 'd' ? D.d.filter((x) => matchable(x) && partD(x)) : D.c.filter(partC)).filter((x) => x._k.includes(k))));
        if (v) text(s, x + bw / 2, y(v) - 5, n0(v), {'text-anchor': 'middle', class: 'ink', 'font-size': 11});
      });
      text(s, cx, H - 10, KSNum[k].replace('Key stage', 'KS'), {'text-anchor': 'middle', class: 'ink', 'font-weight': 600});
    });
    if (!$('cc-vol-key')) { const k = document.createElement('div'); k.className = 'cc-key'; k.id = 'cc-vol-key'; k.innerHTML = '<span><i class="cc-sw cur"></i>Today</span><span><i class="cc-sw dr"></i>The draft</span>'; host.after(k); }
    const both = (side, k) => { const rows = (side === 'd' ? D.d.filter((x) => matchable(x) && partD(x)) : D.c.filter(partC)).filter((x) => x._k.includes(k)); return [rows.length, rows.reduce((a, r) => a + (r.t.match(/[A-Za-z0-9']+/g) || []).length, 0)]; };
    X.put('cc-vol', () => ({cols: [{t: 'Key stage'}, cnt('Statements today'), cnt('Statements in the draft'), cnt('Words today'), cnt('Words in the draft')],
      rows: present.map((k) => { const c = both('c', k), d = both('d', k); return {me: k === st.ks, cells: [KSNum[k], c[0], d[0], c[1], d[1]]}; }), note: 'A statement set out across two key stages counts in each.'}));
    const tot = (side) => present.reduce((a, k) => a + val(side, k), 0);
    const grow = present.map((k) => [k, val('c', k) ? val('d', k) / val('c', k) : Infinity]).filter((x) => isFinite(x[1])).sort((a, b) => b[1] - a[1]);
    $('cc-vol-h').textContent = !D.cur_subjects.length ? `The draft sets out ${n0(tot('d'))} ${m === 'n' ? 'statements' : 'words'} across ${words(present.length)} key stages`
      : grow.length ? `The draft adds most at ${KSN[grow[0][0]]}, where it is ${grow[0][1].toFixed(1)} times today’s ${m === 'n' ? 'statement count' : 'length'}` : 'The draft covers key stages today’s curriculum does not';
  }
  function niceTicks(max) {
    const step = Math.pow(10, Math.floor(Math.log10(max))), f = max / step, s = f > 5 ? step * 2 : f > 2 ? step : step / 2;
    const out = []; for (let v = 0; v <= max; v += s) out.push(Math.round(v)); return out;
  }

  function drawMatrix() {
    const host = $('cc-matrix'), mv = moves(), present = D.present.filter((k) => mv.some((m) => m.from === k || m.to === k));
    const list = $('cc-move-list');
    if (!mv.length) { X.put('cc-matrix', null); host.innerHTML = '<p class="cc-empty">No matched content to place.</p>'; list.innerHTML = ''; $('cc-move-h').textContent = 'Nothing in the draft is matched to today’s curriculum'; return; }
    const N = {}; mv.forEach((m) => { const k = m.from + '>' + m.to; N[k] = (N[k] || 0) + 1; });
    X.put('cc-matrix', () => ({cols: [{t: 'Key stage today'}].concat(present.map((k) => cnt('Draft: ' + k))), rows: present.map((a) => ({me: a === st.ks, cells: [KSNum[a]].concat(present.map((b) => N[a + '>' + b] || 0))})),
      note: 'Draft statements with a counterpart today, by the key stage each sits in. All key stages.'}));
    const max = Math.max(...Object.values(N));
    const W = Math.min(width(host), 420), L = 54, T = 34, cs = Math.min(76, (W - L) / present.length), H = T + cs * present.length + 8;
    const s = svg(host, L + cs * present.length + 4, H);
    text(s, L + cs * present.length / 2, 12, 'In the draft', {'text-anchor': 'middle', class: 'ink', 'font-weight': 600});
    present.forEach((k, i) => {
      text(s, L + cs * i + cs / 2, T - 6, k, {'text-anchor': 'middle'});
      text(s, L - 8, T + cs * i + cs / 2 + 4, k, {'text-anchor': 'end'});
    });
    const tl = text(s, 10, T + cs * present.length / 2, 'Today', {class: 'ink', 'font-weight': 600, 'text-anchor': 'middle', transform: `rotate(-90 10 ${T + cs * present.length / 2})`});
    present.forEach((a, i) => present.forEach((b, j) => {
      const v = N[a + '>' + b] || 0, t = v / max;
      const pair = readable(v ? mix('#F1ECE0', '#0B1A2E', 0.12 + 0.88 * Math.sqrt(t)) : '#FAF8F3'), fill = v ? pair.bg : '#FAF8F3';
      const r = el('rect', {x: L + cs * j + 1, y: T + cs * i + 1, width: cs - 2, height: cs - 2, fill, stroke: i === j ? '#C9A24B' : 'none', 'stroke-width': i === j ? 2 : 0}, s);
      if (st.ks !== 'all' && (a === st.ks || b === st.ks)) r.setAttribute('opacity', 1); else if (st.ks !== 'all') r.setAttribute('opacity', 0.45);
      tipped(r, `<b>Counterpart today at ${KSN[a]}, draft at ${KSN[b]}</b><br>${n0(v)} statement${v === 1 ? '' : 's'}${i === j ? ' at the same stage' : j > i ? ' later in the draft' : ' earlier in the draft'}`, v ? () => drill('cc-matrix', `Draft at ${KSN[b]}, counterpart today at ${KSN[a]}`, mv.filter((m) => m.from === a && m.to === b).map((m) => m.r)) : null);
      if (v) text(s, L + cs * j + cs / 2, T + cs * i + cs / 2 + 5, n0(v), {'text-anchor': 'middle', 'font-weight': 600, style: `fill:${pair.fg}`, 'font-size': 14});
    }));
    const later = mv.filter((m) => m.dir > 0).length, earlier = mv.filter((m) => m.dir < 0).length, same = mv.length - later - earlier;
    $('cc-move-h').textContent = `${pct(same, mv.length)} of matched draft content sits at the same key stage as its counterpart today; ${n0(later)} statements sit later and ${n0(earlier)} earlier`;
    const focus = mv.filter((m) => m.dir !== 0 && (st.ks === 'all' || m.to === st.ks || m.from === st.ks)).sort((a, b) => Math.abs(b.dir) - Math.abs(a.dir) || b.r.s - a.r.s).slice(0, 6);
    list.innerHTML = focus.length ? `<h3 class="cc-h3">Draft statements whose counterpart today sits at another key stage${st.ks === 'all' ? '' : ', into or out of ' + KSN[st.ks]}</h3><p class="ax-sub">Some are content taught at a different age; some are the draft returning to something today’s curriculum leaves at an earlier stage, such as reading fluency at key stage 3.</p><ul class="cc-moves">${focus.map((m) => `<li><b>${m.from} today → ${m.to} in the draft</b>${esc(m.r.t)}</li>`).join('')}</ul>` : `<p class="cc-empty">No matched content moves into or out of ${KSN[st.ks]}.</p>`;
  }
  // primary years: each matched draft statement placed by its year (or pair of years) today and in the draft
  function yearMoves() {
    const out = [];
    D.d.forEach((r) => {
      if (!matchable(r) || !partD(r) || !(r.b === 'kept' || r.b === 'reworked') || !r.m || !(r.y && r.y.length)) return;
      const o = byId[r.m]; if (!o || !(o.y && o.y.length)) return;
      const dl = yNum(r.y[0]), dh = yNum(r.y[r.y.length - 1]), ol = yNum(o.y[0]), oh = yNum(o.y[o.y.length - 1]);
      out.push({r, o, from: yLab(o), to: yLab(r), dir: dl > oh ? dl - oh : dh < ol ? dh - ol : 0});
    });
    return out;
  }
  function drawYears() {
    const card = $('cc-years').closest('section');
    card.hidden = !hasYears();
    if (card.hidden) return;
    const host = $('cc-years'), list = $('cc-year-list'), all = yearMoves();
    if (!all.length) { X.put('cc-years', null); host.innerHTML = '<p class="cc-empty">No matched primary content to place by year.</p>'; list.innerHTML = ''; $('cc-year-h').textContent = 'Nothing here is matched year to year'; return; }
    const key = (l) => { const m = l.match(/\d+/g).map(Number); return m[0] * 10 + (m.length > 1 ? m[1] - m[0] : 0); };
    const rowsL = [...new Set(all.map((m) => m.from))].sort((a, b) => key(a) - key(b)), colsL = [...new Set(all.map((m) => m.to))].sort((a, b) => key(a) - key(b));
    const short = (l) => l.replace('Years ', 'Y').replace('Year ', 'Y');
    const covers = (l) => { if (!st.y) return false; const m = l.match(/\d+/g).map(Number), y = yNum(st.y); return y >= m[0] && y <= (m[1] || m[0]); };
    const N = {}; all.forEach((m) => { const k = m.from + '>' + m.to; N[k] = (N[k] || 0) + 1; });
    X.put('cc-years', () => ({cols: [{t: 'Year today'}].concat(colsL.map((k) => cnt('Draft: ' + short(k)))), rows: rowsL.map((a) => ({me: covers(a), cells: [a].concat(colsL.map((b) => N[a + '>' + b] || 0))})),
      note: 'Draft statements with a counterpart today, by the year each sits in. All primary years.'}));
    const max = Math.max(...Object.values(N));
    const W = width(host), L = 62, T = 34, cs = Math.max(34, Math.min(64, (W - L - 4) / colsL.length)), H = T + cs * rowsL.length + 8;
    const s = svg(host, L + cs * colsL.length + 4, H);
    text(s, L + cs * colsL.length / 2, 12, 'In the draft', {'text-anchor': 'middle', class: 'ink', 'font-weight': 600});
    colsL.forEach((k, j) => text(s, L + cs * j + cs / 2, T - 6, short(k), {'text-anchor': 'middle', 'font-size': 12}));
    rowsL.forEach((k, i) => text(s, L - 8, T + cs * i + cs / 2 + 4, short(k), {'text-anchor': 'end', 'font-size': 12}));
    text(s, 10, T + cs * rowsL.length / 2, 'Today', {class: 'ink', 'font-weight': 600, 'text-anchor': 'middle', transform: `rotate(-90 10 ${T + cs * rowsL.length / 2})`});
    rowsL.forEach((a, i) => colsL.forEach((b, j) => {
      const v = N[a + '>' + b] || 0, t = v / max, same = all.find((m) => m.from === a && m.to === b), dir = same ? same.dir : null;
      const pair = readable(v ? mix('#F1ECE0', '#0B1A2E', 0.12 + 0.88 * Math.sqrt(t)) : '#FAF8F3'), fill = v ? pair.bg : '#FAF8F3';
      const r = el('rect', {x: L + cs * j + 1, y: T + cs * i + 1, width: cs - 2, height: cs - 2, fill, stroke: v && dir === 0 ? '#C9A24B' : 'none', 'stroke-width': v && dir === 0 ? 2 : 0}, s);
      if (st.y) r.setAttribute('opacity', covers(a) || covers(b) ? 1 : 0.4);
      const where_ = dir === 0 ? 'the same year' : dir > 0 ? 'later in the draft' : 'earlier in the draft';
      tipped(r, `<b>Today ${lc(a)}, the draft ${lc(b)}</b><br>${n0(v)} statement${v === 1 ? '' : 's'}${v ? ', ' + where_ : ''}`, v ? () => drill('cc-years', `Draft ${lc(b)}, counterpart today ${lc(a)}`, all.filter((m) => m.from === a && m.to === b).map((m) => m.r)) : null);
      if (v) text(s, L + cs * j + cs / 2, T + cs * i + cs / 2 + 5, n0(v), {'text-anchor': 'middle', 'font-weight': 600, style: `fill:${pair.fg}`, 'font-size': cs < 44 ? 12 : 14});
    }));
    const mv = st.y ? all.filter((m) => covers(m.from) || covers(m.to)) : all;
    const later = mv.filter((m) => m.dir > 0).length, earlier = mv.filter((m) => m.dir < 0).length, same = mv.length - later - earlier;
    $('cc-year-h').textContent = !mv.length ? `No matched content touches ${ksLabel()}`
      : `${pct(same, mv.length)} of matched ${st.y ? 'content touching ' + ksLabel() : 'primary content'} sits in the same year as its counterpart today; ${n0(later)} statement${later === 1 ? '' : 's'} sit${later === 1 ? 's' : ''} later and ${n0(earlier)} earlier`;
    const focus = mv.filter((m) => m.dir !== 0).sort((a, b) => (b.r.b === 'kept') - (a.r.b === 'kept') || b.r.s - a.r.s).slice(0, 6);
    list.innerHTML = focus.length ? `<h3 class="cc-h3">The closest matches that sit in a different year${st.y ? ', into or out of ' + ksLabel() : ''}</h3><ul class="cc-moves">${focus.map((m) => `<li><b>${esc(m.from)} today → ${esc(lc(m.to))} in the draft</b>${esc(m.r.t)}<span class="cc-meta">Today: ${esc(m.o.t)}</span></li>`).join('')}</ul>` : `<p class="cc-empty">Every matched statement here sits in the same year as its counterpart.</p>`;
  }
  function mix(a, b, t) {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }

  function dotChart(host, key, max, fmt) {
    const W = width(host), present = D.present, H = 46 * present.length + 34, L = 58, R = 16;
    const s = svg(host, W, H), x = (v) => L + (W - L - R) * v / max;
    [0, max / 2, max].forEach((t) => { el('line', {x1: x(t), x2: x(t), y1: 6, y2: H - 22, stroke: '#EEF1F5'}, s); text(s, x(t), H - 6, fmt(t), {'text-anchor': 'middle'}); });
    present.forEach((k, i) => {
      const y = 22 + 46 * i;
      text(s, L - 8, y + 4, k, {'text-anchor': 'end', class: 'ink', 'font-weight': 600});
      const c = (D.prog.c || []).find((p) => p.ks === k), d = (D.prog.d || []).find((p) => p.ks === k);
      const cv = c && c[key], dv = d && d[key];
      if (cv == null && dv == null) { text(s, L, y + 4, k === present[0] ? 'First stage: nothing before it' : 'Not in both curricula', {}); return; }
      if (cv != null && dv != null) el('line', {x1: x(cv), x2: x(dv), y1: y, y2: y, stroke: '#B9C1CE', 'stroke-width': 2}, s);
      if (cv != null) { const e = el('circle', {cx: x(cv), cy: y, r: 7, fill: COL.cur}, s); tipped(e, `<b>${KSNum[k]}, today</b><br>${fmt(cv)}`); }
      if (dv != null) { const e = el('rect', {x: x(dv) - 7, y: y - 7, width: 14, height: 14, fill: COL.dr, transform: `rotate(45 ${x(dv)} ${y})`}, s); tipped(e, `<b>${KSNum[k]}, the draft</b><br>${fmt(dv)}`); }
    });
  }
  function drawBuild() {
    const has = (D.prog.d || []).some((p) => p.build != null);
    if (!has) { X.put('cc-build', null); $('cc-build').innerHTML = $('cc-fresh').innerHTML = '<p class="cc-empty">One key stage only: nothing to build on.</p>'; $('cc-build-h').textContent = 'There is only one key stage to compare'; return; }
    dotChart($('cc-build'), 'build', 100, (v) => Math.round(v));
    dotChart($('cc-fresh'), 'fresh', Math.max(40, ...(D.prog.d || []).concat(D.prog.c || []).map((p) => p.fresh || 0)), (v) => Math.round(v) + '%');
    if (!$('cc-build-key')) { const k = document.createElement('div'); k.className = 'cc-key'; k.id = 'cc-build-key'; k.innerHTML = '<span><i class="cc-sw cur" style="border-radius:50%"></i>Today</span><span><i class="cc-sw dr" style="transform:rotate(45deg) scale(.85)"></i>The draft</span>'; $('cc-fresh').closest('.ax-two').after(k); }
    X.put('cc-build', () => { const v = (side, k, key) => { const p = (D.prog[side] || []).find((x) => x.ks === k); return p && p[key] != null ? Math.round(p[key]) : null; };
      return {cols: [{t: 'Key stage'}, cnt('Builds on, today'), cnt('Builds on, the draft'), pcol('Fresh, today'), pcol('Fresh, the draft')], rows: D.present.map((k) => ({me: k === st.ks, cells: [KSNum[k], v('c', k, 'build'), v('d', k, 'build'), v('c', k, 'fresh'), v('d', k, 'fresh')]})),
        note: 'Builds on is a score from 0 to 100. A dash means there is no earlier stage to build on, or no content at that stage.'}; });
    const ds = (D.prog.d || []).filter((p) => p.build != null), cs = (D.prog.c || []).filter((p) => p.build != null);
    const avg = (a) => a.reduce((t, p) => t + p.build, 0) / Math.max(a.length, 1);
    if (!cs.length) { $('cc-build-h').textContent = `In the draft, each key stage builds on the last at about ${Math.round(avg(ds))} on the 0 to 100 scale`; return; }
    const g = avg(ds) - avg(cs);
    $('cc-build-h').textContent = Math.abs(g) < 3 ? 'Each key stage builds on the one before about as closely in the draft as today'
      : g > 0 ? `In the draft each key stage builds more closely on the one before: ${Math.round(avg(ds))} against ${Math.round(avg(cs))} today` : `In the draft each key stage builds less closely on the one before: ${Math.round(avg(ds))} against ${Math.round(avg(cs))} today`;
  }

  /* ---------- strands ---------- */
  function drawStrands() {
    const F = figures(), host = $('cc-strands'), W = width(host);
    const m = new Map(); F.d.forEach((r) => { if (!m.has(r.st)) m.set(r.st, {n: 0}); const o = m.get(r.st); o.n++; o[r.b] = (o[r.b] || 0) + 1; });
    const list = [...m.entries()].sort((a, b) => b[1].n - a[1].n), max = Math.max(1, ...list.map((x) => x[1].n));
    X.put('cc-strands', list.length ? () => ({cols: [{t: 'Strand of the draft'}, cnt('Statements')].concat(BANDS.slice(0, 4).map(([, l]) => cnt(l))), rows: list.map(([n, o]) => ({cells: [n, o.n].concat(BANDS.slice(0, 4).map(([k]) => o[k] || 0))}))}) : null);
    const rh = 46, H = rh * list.length + 6, s = svg(host, W, H);
    list.forEach(([name, o], i) => {
      const y = i * rh;
      const nm = text(s, 0, y + 14, name.length > 70 ? name.slice(0, 68) + '…' : name, {class: 'ink', 'font-weight': 600});
      tipped(nm, `<b>${esc(name)}</b><br>${n0(o.n)} statements`, () => drill('cc-strands', name, F.d.filter((x) => x.st === name)));
      text(s, W, y + 14, n0(o.n), {'text-anchor': 'end'});
      let x = 0; const bw = (W - 40) * o.n / max;
      ['kept', 'reworked', 'related', 'new'].forEach((k) => { const v = o[k] || 0; if (!v) return; const w = bw * v / o.n; const r = el('rect', {x, y: y + 20, width: Math.max(1, w - 1), height: 16, fill: COL[k]}, s); tipped(r, `<b>${esc(name)}</b><br>${BL[k]}: ${n0(v)} of ${n0(o.n)}`, () => drill('cc-strands', `${name}: ${lc(BL[k])}`, F.d.filter((x) => x.st === name && x.b === k))); x += w; });
    });
    if (!$('cc-str-key')) { const k = document.createElement('div'); k.className = 'cc-key'; k.id = 'cc-str-key'; k.innerHTML = keyHTML(['kept', 'reworked', 'related', 'new']); host.after(k); }
    const newest = list.filter((x) => x[1].n >= 3).map(([n, o]) => [n, (o.new || 0) / o.n]).sort((a, b) => b[1] - a[1])[0];
    $('cc-str-h').textContent = !list.length ? 'No strands at this stage' : newest && newest[1] >= 0.25 && F.c.length ? `${cap(newest[0])} has the most new content: ${Math.round(newest[1] * 100)}% of its statements` : `${cap(words(list.length))} strands; ${lc(list[0][0])} is the largest, with ${n0(list[0][1].n)} statements`;
    drawFlow(F);
  }

  function drawFlow(F) {
    const host = $('cc-flow');
    if (!F.c.length) { X.put('cc-flow', null); host.innerHTML = '<p class="cc-empty">Nothing in today’s curriculum at this stage to trace.</p>'; $('cc-flow-h').textContent = 'No current strands to trace from'; return; }
    const NEWN = 'New, or only loosely related', GONE = 'No close match found';
    const links = new Map(), add = (a, b) => { const k = a + '\u0001' + b; links.set(k, (links.get(k) || 0) + 1); };
    F.d.forEach((r) => { if ((r.b === 'kept' || r.b === 'reworked') && byId[r.m]) add(byId[r.m].st, r.st); else add(NEWN, r.st); });
    F.c.forEach((r) => { if (r.b === 'gone') add(r.st, GONE); });
    X.put('cc-flow', () => ({cols: [{t: 'From, in today’s curriculum'}, {t: 'To, in the draft'}, cnt('Statements')], rows: [...links.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({cells: k.split('\u0001').concat(v)})),
      note: 'Draft statements, except the rows ending “No close match found”, which count today’s.'}));
    const L = new Map(), R = new Map();
    links.forEach((v, k) => { const [a, b] = k.split('\u0001'); L.set(a, (L.get(a) || 0) + v); R.set(b, (R.get(b) || 0) + v); });
    const order = (M, last) => [...M.entries()].sort((a, b) => (a[0] === last) - (b[0] === last) || b[1] - a[1]);
    const left = order(L, NEWN);
    // right-hand strands in the order of where their content comes from, so fewer bands cross
    const li = new Map(left.map(([n], i) => [n, i])), bary = new Map();
    links.forEach((v, k) => { const [a, b] = k.split(''); const o = bary.get(b) || [0, 0]; o[0] += li.get(a) * v; o[1] += v; bary.set(b, o); });
    const right = [...R.entries()].sort((a, b) => (a[0] === GONE) - (b[0] === GONE) || bary.get(a[0])[0] / bary.get(a[0])[1] - bary.get(b[0])[0] / bary.get(b[0])[1]);
    const total = [...links.values()].reduce((a, b) => a + b, 0);
    const W = width(host), narrow = W < 640, lw = narrow ? W * 0.36 : Math.min(300, W * 0.3), rw = lw, gap = 6;
    const unitH = Math.max(3, Math.min(14, 640 / total));
    const colH = (arr) => arr.reduce((a, x) => a + Math.max(x[1] * unitH, 14) + gap, 0);
    const H = Math.max(colH(left), colH(right)) + 10;
    const s = svg(host, W, H);
    const place = (arr) => { let y = 0; const pos = new Map(); arr.forEach(([n, v]) => { const h = Math.max(v * unitH, 14); pos.set(n, {y, h, used: 0, v}); y += h + gap; }); return pos; };
    const PL = place(left), PR = place(right);
    const x0 = lw, x1 = W - rw;
    const lab = (n, max) => n.length > max ? n.slice(0, max - 1) + '…' : n;
    const maxc = Math.floor(lw / (narrow ? 6.2 : 6.6));
    // links, largest first, stacked within each node
    [...links.entries()].sort((a, b) => b[1] - a[1]).forEach(([k, v]) => {
      const [a, b] = k.split('\u0001'), pa = PL.get(a), pb = PR.get(b);
      const ha = pa.h * v / pa.v, hb = pb.h * v / pb.v;
      const ya = pa.y + pa.used, yb = pb.y + pb.used; pa.used += ha; pb.used += hb;
      const mx = (x0 + x1) / 2;
      const d = `M${x0},${ya}C${mx},${ya} ${mx},${yb} ${x1},${yb}L${x1},${yb + hb}C${mx},${yb + hb} ${mx},${ya + ha} ${x0},${ya + ha}Z`;
      const col = a === NEWN ? COL.new : b === GONE ? '#B9C1CE' : a === b ? COL.kept : COL.reworked;
      const p = el('path', {d, fill: col, 'fill-opacity': a === b ? 0.55 : 0.4}, s);
      tipped(p, `<b>${esc(a)}</b> → <b>${esc(b)}</b><br>${n0(v)} statement${v === 1 ? '' : 's'}`, () => drill('cc-flow', `${a} → ${b}`, flowRows(F, a, b)));
      p.addEventListener('mouseenter', () => p.setAttribute('fill-opacity', 0.85)); p.addEventListener('mouseleave', () => p.setAttribute('fill-opacity', a === b ? 0.55 : 0.4));
    });
    PL.forEach((p, n) => { tipped(el('rect', {x: 0, y: p.y, width: x0, height: p.h, fill: 'transparent'}, s), `<b>${esc(n)}</b>`, () => drill('cc-flow', n, flowRows(F, n, null))); el('rect', {x: x0 - 4, y: p.y, width: 4, height: p.h, fill: n === NEWN ? COL.new : '#0B1A2E'}, s); text(s, x0 - 10, p.y + Math.min(p.h / 2 + 4, 14), lab(n, maxc), {'text-anchor': 'end', class: 'ink', 'font-size': narrow ? 11 : 12}); });
    PR.forEach((p, n) => { tipped(el('rect', {x: x1, y: p.y, width: rw, height: p.h, fill: 'transparent'}, s), `<b>${esc(n)}</b>`, () => drill('cc-flow', n, flowRows(F, null, n))); el('rect', {x: x1, y: p.y, width: 4, height: p.h, fill: n === GONE ? '#8A96A8' : '#0B1A2E'}, s); text(s, x1 + 10, p.y + Math.min(p.h / 2 + 4, 14), lab(n, maxc), {class: 'ink', 'font-size': narrow ? 11 : 12}); });
    const cross = [...links.entries()].filter(([k]) => { const [a, b] = k.split('\u0001'); return a !== NEWN && b !== GONE && a !== b; }).reduce((t, [, v]) => t + v, 0);
    const matched = [...links.entries()].filter(([k]) => { const [a, b] = k.split('\u0001'); return a !== NEWN && b !== GONE; }).reduce((t, [, v]) => t + v, 0);
    $('cc-flow-h').textContent = matched ? `${pct(matched - cross, matched)} of matched content stays in a strand of the same name; the rest is regrouped` : 'Nothing here is matched to today’s curriculum';
    if (!$('cc-flow-key')) { const k = document.createElement('div'); k.className = 'cc-key'; k.id = 'cc-flow-key'; k.innerHTML = '<span><i class="cc-sw kept"></i>Same strand name</span><span><i class="cc-sw reworked"></i>Regrouped</span><span><i class="cc-sw new"></i>New, or only loosely related</span><span><i class="cc-sw related"></i>No close match found</span>'; host.after(k); }
  }

  function flowRows(F, a, b) {
    const NEWN = 'New, or only loosely related', GONE = 'No close match found';
    if (b === GONE) return F.c.filter((r) => r.b === 'gone' && (a == null || r.st === a));
    if (a === GONE) return [];
    return F.d.filter((r) => {
      const linked = (r.b === 'kept' || r.b === 'reworked') && byId[r.m];
      const from = linked ? byId[r.m].st : NEWN;
      return (a == null || from === a) && (b == null || r.st === b);
    }).concat(a != null && b == null ? F.c.filter((r) => r.b === 'gone' && r.st === a) : []);
  }

  /* ---------- size of change: every subject, counted afresh from its statements (scripts/curriculum_change.py) ---------- */
  const CH_COLS = [['cw', 'Words today'], ['dw', 'Words in the draft'], ['cn', 'Statements today'], ['dn', 'Statements in the draft'], ['kept', 'Carried over'], ['reworked', 'Reworked'], ['related', 'Related only'], ['new', 'New'], ['gone', 'No close match found'], ['listed', 'Listed items']];
  let CH = null, chKs = 'all';
  async function drawChange() {
    if (!CH) { if (!cache.change) cache.change = getJSON('/curriculum/data/change.json').catch(() => null); CH = await cache.change; if (!CH) return; }
    const seg = $('cc-change-ks');
    if (!seg.childElementCount) [['all', 'All'], ...KS.map((k) => [k, k])].forEach(([k, l]) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = l;
      b.addEventListener('click', () => { chKs = k; drawChange(); }); seg.appendChild(b);
    });
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === chKs));
    const rows = CH.subjects.map((s) => ({s, r: s.stages[chKs]})), tot = {};
    CH_COLS.forEach(([c]) => { tot[c] = rows.reduce((a, x) => a + (x.r ? x.r[c] : 0), 0); });
    const cell = (r, c) => r ? n0(r[c]) : '–';
    $('cc-change').innerHTML = `<table class="cc-ctab"><caption class="cc-vh">Size of change, ${chKs === 'all' ? 'all key stages' : KSN[chKs]}</caption><thead><tr><th scope="col">Subject</th>${CH_COLS.map(([c, l]) => `<th scope="col" class="c-${c}">${l}</th>`).join('')}</tr></thead><tbody>`
      + rows.map(({s, r}) => `<tr class="${s.key === st.s ? 'on' : ''}${r ? '' : ' na'}"><th scope="row"><a href="?s=${s.key}&ks=${chKs}" data-s="${s.key}">${esc(s.name)}</a>${r ? '' : ' <small>none at this key stage</small>'}</th>${CH_COLS.map(([c]) => `<td class="c-${c}">${cell(r, c)}</td>`).join('')}</tr>`).join('')
      + `</tbody><tfoot><tr><th scope="row">All subjects</th>${CH_COLS.map(([c]) => `<td class="c-${c}">${n0(tot[c])}</td>`).join('')}</tr></tfoot></table>`;
    $('cc-change').querySelectorAll('a[data-s]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); st.s = a.dataset.s; st.part = ''; if (chKs !== 'all') st.ks = chKs; drill(null); $('cc-subj').value = st.s; load().then(changed); }));
    const both = rows.filter((x) => x.r && x.r.cw), grew = both.filter((x) => x.r.dw > x.r.cw);
    const top = both.slice().sort((a, b) => b.r.dw / b.r.cw - a.r.dw / a.r.cw)[0];
    const at = chKs === 'all' ? '' : ' at ' + KSN[chKs], cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const lead = grew.length === both.length ? `Every subject shared with today’s curriculum is longer in the draft${at}` : `${cap(words(grew.length))} of the ${words(both.length)} subjects shared with today’s curriculum are longer in the draft${at}`;
    $('cc-change-h').textContent = both.length ? `${lead}; ${top.s.key === "english" ? top.s.name : lc(top.s.name)} grows most, to ${(top.r.dw / top.r.cw).toFixed(1)} times as many words` : '';
    $('cc-change-src').textContent = 'Statutory statements only; words counted in those statements. New is an upper bound: in the hand check, 10 of 40 statements called new had a counterpart a reader would accept (Method).';
    X.put('cc-change');
  }
  function changeTable() {          // every key stage, whichever is on screen
    const rows = []; if (CH) CH.subjects.forEach((s) => ['all', ...KS].forEach((k) => { const r = s.stages[k]; if (r) rows.push({cells: [s.name, k === 'all' ? 'All key stages' : k].concat(CH_COLS.map(([c]) => r[c]))}); }));
    return {cols: [{t: 'Subject'}, {t: 'Key stage'}].concat(CH_COLS.map(([, l]) => cnt(l))), rows};
  }
  function sharedTable() {
    const z = (v) => (v == null ? null : Math.round(v));
    return {cols: [{t: 'Subject'}].concat(KS.map(cnt), [cnt('All key stages'), cnt('Statements in the draft'), cnt('Statements today')]), rows: IDX.families.map((f) => ({cells: [f.name].concat(KS.map((k) => z(f.ks[k] && f.ks[k].idx)), [z(f.idx), f.d.n, f.c.n])}))};
  }

  /* ---------- all subjects ---------- */
  function drawAll() {
    drawChange();
    const fams = IDX.families.filter((f) => f.idx != null || f.key === 'rshe');
    const cols = ['KS1', 'KS2', 'KS3', 'KS4'];
    const cell = (v) => { if (v == null) return '<span class="cell na">–</span>'; const c = readable(mix('#F1ECE0', '#0B1A2E', Math.min(1, v / 100))); return `<span class="cell" style="background:${c.bg};color:${c.fg}">${Math.round(v)}</span>`; };
    const ranked = fams.filter((f) => f.idx != null).sort((a, b) => b.idx - a.idx);
    const go = (f, k, v) => v == null ? cell(v) : `<button type="button" class="cc-cellbtn" data-k="${k}" aria-label="${Math.round(v)}: ${esc(f.name)} at ${k === 'all' ? 'all key stages' : KSN[k]}. Opens this subject">${cell(v)}</button>`;
    $('cc-heat').innerHTML = `<table class="cc-heat"><thead><tr><th>Subject</th>${cols.map((k) => `<th>${k}</th>`).join('')}<th>All</th></tr></thead><tbody>${fams.map((f) => `<tr class="${f.key === st.s ? 'on' : ''}" data-s="${f.key}"><td><a href="?s=${f.key}&ks=${st.ks}" data-s="${f.key}">${esc(f.name)}</a></td>${cols.map((k) => `<td>${go(f, k, f.ks[k] ? f.ks[k].idx : null)}</td>`).join('')}<td>${go(f, 'all', f.idx)}</td></tr>`).join('')}</tbody></table>`;
    const open = (s_, k) => { st.s = s_; st.part = ''; if (k) st.ks = k; drill(null); $('cc-subj').value = s_; load().then(changed); };
    $('cc-heat').querySelectorAll('a[data-s]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); open(a.dataset.s); }));
    $('cc-heat').querySelectorAll('.cc-cellbtn').forEach((b) => b.addEventListener('click', () => open(b.closest('tr').dataset.s, b.dataset.k)));
    X.put('cc-heat');
    $('cc-all-h').textContent = ranked.length ? `${ranked[0].name} shares most with today’s curriculum; ${lc(ranked[ranked.length - 1].name)} shares least` : '';
    // sizes: dumbbell
    const host = $('cc-size'), W = width(host), list = IDX.families.slice().sort((a, b) => b.d.n - a.d.n);
    X.put('cc-size', () => ({cols: [{t: 'Subject'}, cnt('Statements today'), cnt('Statements in the draft')], rows: list.map((f) => ({me: f.key === st.s, cells: [f.name, f.c.n || null, f.d.n]})), note: 'A dash means the subject has no programme of study today.'}));
    const L = Math.min(190, W * 0.38), R = 40, rh = 30, H = rh * list.length + 30, max = Math.max(...list.map((f) => Math.max(f.d.n, f.c.n)));
    const s = svg(host, W, H), x = (v) => L + (W - L - R) * v / max;
    niceTicks(max).forEach((t) => { el('line', {x1: x(t), x2: x(t), y1: 0, y2: H - 22, stroke: '#EEF1F5'}, s); text(s, x(t), H - 6, n0(t), {'text-anchor': 'middle'}); });
    list.forEach((f, i) => {
      const y = 14 + i * rh;
      text(s, L - 10, y + 4, f.name.length > 26 && W < 500 ? f.name.replace('Relationships, sex and health education', 'RSHE') : f.name, {'text-anchor': 'end', class: 'ink', 'font-weight': f.key === st.s ? 700 : 400});
      if (f.c.n) el('line', {x1: x(f.c.n), x2: x(f.d.n), y1: y, y2: y, stroke: '#B9C1CE', 'stroke-width': 2}, s);
      if (f.c.n) { const c = el('circle', {cx: x(f.c.n), cy: y, r: 6, fill: COL.cur}, s); tipped(c, `<b>${esc(f.name)}, today</b><br>${n0(f.c.n)} statements`); }
      const d = el('rect', {x: x(f.d.n) - 6, y: y - 6, width: 12, height: 12, fill: COL.dr, transform: `rotate(45 ${x(f.d.n)} ${y})`}, s); tipped(d, `<b>${esc(f.name)}, the draft</b><br>${n0(f.d.n)} statements`);
      const hit = el('rect', {x: 0, y: y - rh / 2, width: L - 4, height: rh, fill: 'transparent'}, s);
      tipped(hit, `<b>${esc(f.name)}</b>`, () => { st.s = f.key; st.part = ''; drill(null); $('cc-subj').value = f.key; load().then(changed); });
    });
    if (!$('cc-size-key')) { const k = document.createElement('div'); k.className = 'cc-key'; k.id = 'cc-size-key'; k.innerHTML = '<span><i class="cc-sw cur" style="border-radius:50%"></i>Today</span><span><i class="cc-sw dr" style="transform:rotate(45deg) scale(.85)"></i>The draft</span>'; host.after(k); }
    const longer = IDX.families.filter((f) => f.c.n && f.d.n > f.c.n).length, both = IDX.families.filter((f) => f.c.n).length;
    $('cc-size-h').textContent = longer === both ? `The draft has more statements than today’s curriculum in all ${words(both)} subjects the two share` : `The draft has more statements in ${words(longer)} of the ${words(both)} subjects the two share`;
  }

  /* ---------- method ---------- */
  function drawMethod() {
    if ($('cc-method').dataset.done) return;
    const m = IDX.draft, b = IDX.bands;
    $('cc-method').dataset.done = 1;
    $('cc-method').innerHTML = `
<p>This tool sets every statutory statement of the draft national curriculum for England beside its closest counterpart in the national curriculum schools follow now, and the other way round. It describes how the two texts differ; it does not judge either.</p>
<h3>Sources</h3>
<ul>
<li><b>The draft:</b> ${esc(m.source)}, release ${esc(m.release)} (commit ${esc((m.commit || '').slice(0, 7))}, ${esc(m.commit_date)}), published by the Department for Education with Oak National Academy at <a href="${esc(m.site)}">nationalcurriculum.uk</a>; data from <a href="${esc(m.url)}">the published dataset</a>. It is a draft for consultation and not statutory; schools follow the current curriculum until the Department says otherwise.</li>
<li><b>The current curriculum:</b> <a href="${esc(IDX.current.url)}">National curriculum in England: programmes of study</a> (gov.uk), the HTML version of each subject’s programme of study, last updated between 2013 and 2021. ${D ? D.sources.current.map((x) => `${esc(x.title)} (updated ${esc(x.updated)})`).join('; ') : ''}.</li>
<li>Both contain public sector information licensed under the Open Government Licence v3.0. Statements are quoted as published; nothing here is an official document. Compared on ${esc(IDX.built)}.</li>
</ul>
<h3>What counts as a statement</h3>
<p>One statutory bullet point. In the draft that is a content descriptor or one of the sub-content descriptors under it; in the current curriculum, a bullet of a programme of study or a bullet nested under it. Non-statutory notes, guidance and examples are left out of both, as are the purpose of study and attainment targets. Each subject’s aims are compared separately. In languages, the draft’s word lists and phonemes are counted but not matched, as the current curriculum has no lists to set them against. Draft content marked non-statutory is left out. Science is compared as one subject: the draft’s biology, chemistry and physics together against today’s science. English includes the draft’s drama, and design and technology its food and nutrition, which today sit inside English and design and technology.</p>
<h3>How statements are matched</h3>
<p>Every statement is compared with every statement of the other curriculum in the same subject, in two ways:</p>
<ul>
<li><b>Meaning</b>: how close the two sentences are in meaning, from 0 to 1, using a published open sentence model (${esc(IDX.model)}) run on this computer, with no text sent anywhere. A sub-statement is read both alone and after the words of the statement above it, and the higher score is kept.</li>
<li><b>Wording</b>: how many important words the two share, from 0 to 1: the cosine similarity of their word stems and pairs of stems, each weighted by how rare it is in the subject (TF-IDF).</li>
</ul>
<p>A statement’s counterpart is the one with the highest combined score (0.7 × meaning + 0.3 × wording), preferring one in the same key stage when it is within 0.03 of the best. Each match is then placed in a band:</p>
<table><tr><th>Band</th><th>Rule</th></tr>
<tr><td><i class="cc-sw kept"></i> Carried over</td><td>wording ${b.keep_lex} or more, or meaning ${b.keep_sem} or more with wording ${b.keep_sem_lex} or more</td></tr>
<tr><td><i class="cc-sw reworked"></i> Reworked</td><td>meaning ${b.rew_sem} or more, or meaning ${b.rew_sem2} or more with wording ${b.rew_lex2} or more, or wording ${b.rew_lex} or more</td></tr>
<tr><td><i class="cc-sw related"></i> Related only</td><td>meaning ${b.rel_sem} or more, or wording ${b.rel_lex} or more: the same topic, not a counterpart</td></tr>
<tr><td><i class="cc-sw new"></i> New / <i class="cc-sw gone"></i> No close match found</td><td>below that</td></tr></table>
<p><b>Sets.</b> One broad statement is often split into several narrower ones, which no one-to-one match can see. So a statement with no single counterpart is also compared with the two or three closest statements of the other curriculum read together (each at least ${IDX.bands.set_member} on meaning by itself), and with a statement read together with its sub-statements. If the set passes the same rules, the set becomes its counterpart, shown as reworked and marked “(set)”, with every member listed in the side-by-side view.</p>
<p>The thresholds were first set by reading samples of pairs in English, computing, history, art and mathematics, then retuned on the hand check below, choosing the rule on half the checked pairs and testing it on the other half.</p>
${checkHTML()}
<h3>The measures</h3>
<ul>
<li><b>Shared content</b> (0 to 100): the share of the draft’s statements with a counterpart (carried over or reworked) today, and the share of today’s with one in the draft, combined as a harmonic mean, so a high score needs both. A key stage’s score counts statements taught in it.</li>
<li><b>Timing</b>: for each draft statement with a counterpart, the key stage it sits in now against the key stage it sits in the draft.</li>
<li><b>Year by year</b> (primary English, mathematics and science, which both curricula set out by year or pair of years): the same, by year. A statement and its counterpart are in the same year when their years overlap, so a draft statement for years 3 and 4 is in the same year as today’s year 4. Choosing a year shows every statement set out for that year or a pair of years that includes it, with statements for a whole key stage alongside.</li>
<li><b>Size of change</b> (All subjects): for each subject and key stage, the words and statutory statements in each curriculum, and how many of the draft’s statements are carried over, reworked (reworded), related only or new (added), and for how many of today’s no close match was found. A statement set out across two key stages counts in each. The figures are counted afresh from the statements by <code>scripts/curriculum_change.py</code>, and a test checks they agree with the matching. In languages, the draft’s word list items and sounds are given as listed items, not matched; the <a href="/curriculum/languages/">Languages lists</a> page shows them.</li>
<li><b>Downloads</b>: the bar under each chart shows its figures as a table and saves the chart as an image (PNG) or the figures as CSV. The side-by-side statements, the statements with no close match, any list opened from a chart and the all-subjects tables can be saved as CSV too. Lists of statements carry each statement’s match, its counterpart and both similarity scores, and every row of a CSV names its source.</li>
<li><b>Builds on</b> (0 to 100): for each statement in a key stage, the meaning similarity of the closest statement in the key stage before, averaged. <b>Fresh</b>: the share of a key stage’s statements with no statement in any earlier key stage at a meaning of ${b.rew_sem2} or more. Both are computed within one curriculum, so the two curricula can be compared stage by stage.</li>
<li><b>Words that rose and fell</b>: each word’s use in the draft against today’s, as a log-odds ratio with an informative Dirichlet prior (Monroe, Colaresi and Quinn, 2008), shown where the z-score is beyond 1.96. A single key stage is judged against the whole subject’s use of each word; where that leaves fewer than four words, the subject’s list is shown instead.</li>
</ul>
<h3>What to bear in mind</h3>
<ul>
<li>The two texts are written differently. The draft breaks content into finer statements, so a broad statement of today’s curriculum can be spread across several narrower ones and show “no close match found” when its content has been divided up. Read each against the draft as a whole.</li>
<li>Similarity is measured on wording and meaning, by a model; a pair can be close in words and different in demand. Use the side-by-side view to read the statements themselves.</li>
<li>Today’s current curriculum points to appendices for spelling and grammar (English) and to lists elsewhere; those appendices are not compared.</li>
<li>Relationships, sex and health education has no programme of study in today’s national curriculum; it is taught under separate statutory guidance, which is not compared here.</li>
<li>The draft may change after consultation. This comparison will be rebuilt when it does.</li>
</ul>
<h3>Change log</h3>
<ul>
<li>27 December 2026: “Not in the draft” now reads “No close match found”, with the hand check beside the count. The matching and the figures are unchanged.</li>
<li>4 December 2026: Size of change table on All subjects; Languages lists page; Method updated.</li>
<li>3 December 2026: gaps marked on the selectors (key stages, parts, years).</li>
<li>1 December 2026: GCSE and Threads pages; year by year for primary English, mathematics and science; downloads.</li>
<li>30 November 2026: first version, from release 0.1.0 of the draft.</li>
</ul>
<h3>Reproduce it</h3>
<p>The scripts are <code>scripts/fetch_curriculum.py</code>, <code>scripts/curriculum_parse.py</code>, <code>scripts/build_curriculum.py</code> and <code>scripts/curriculum_change.py</code> in the site’s repository; <code>scripts/test_curriculum.py</code> checks the figures.</p>
<p class="cc-fb"><a href="#feedback">Tell me what you see</a> in the form below: an error, a gap, or something that would help.</p>`;
  }

  function checkRate(k) { const c = IDX.check && IDX.check.bands[k]; return c && c.n ? Math.round(100 * c.counterpart / c.n) : null; }
  function handNote() { const c = IDX.check && IDX.check.bands['gone/c']; return c && c.n ? `In a hand check across subjects, ${n0(c.counterpart)} of ${n0(c.n)} had a counterpart after all` : ''; }
  function checkHTML() {
    const C = IDX.check; if (!C) return '';
    const row = (k, label) => { const c = C.bands[k]; return c ? `<tr><td>${label}</td><td>${n0(c.n)}</td><td>${n0(c.counterpart)} (${Math.round(100 * c.counterpart / c.n)}%)</td></tr>` : ''; };
    return `<h3>Checked by hand</h3>
<p>${esc(C.how)} A reviewer’s “Same” or “Reworked” counts as a true counterpart. With the bands as published, the tool and the reviewers agree on whether a pair is a counterpart for <b>${C.agree}%</b> of pairs. When the tool says a statement has a counterpart (carried over or reworked), the reviewers agree <b>${C.precision}%</b> of the time; of the pairs the reviewers judged counterparts, the tool finds <b>${C.recall}%</b>.</p>
<table><tr><th>Band given by the tool</th><th>Pairs checked</th><th>Judged a true counterpart</th></tr>
${row('kept/d', 'Carried over')}${row('reworked/d', 'Reworked')}${row('related/d', 'Related only (draft)')}${row('new/d', 'New in the draft')}${row('related/c', 'Related only (today)')}${row('gone/c', 'No close match found')}</table>
<p>So the tool is cautious: what it calls carried over or reworked can be relied on, but some of what it calls new, related only or without a close match has a counterpart a teacher would recognise, often because one broad statement has been split into several. Read the “new” and “no close match found” figures as upper bounds. The checked pairs and judgements are kept with the data (<code>data/raw/curriculum/check_pairs.json</code>).</p>
${C.sets ? `<p><b>Set matches</b> were added after this check, to catch broad statements split into several. A second blind check of ${n0(C.sets.n)} set matches found that the set covered the statement in ${n0(C.sets.counterpart_le3)} of the ${n0(C.sets.n_le3)} sets of two or three statements (${Math.round(100 * C.sets.counterpart_le3 / C.sets.n_le3)}%); sets of four did worse and are not used. Set matches are less certain than single ones, and most misses were a narrow statement, such as one spelling pattern, set against general ones: read a “(set)” match against its members. Pairs and judgements: <code>data/raw/curriculum/check_sets.json</code>.</p>` : ''}`;
  }

  /* ---------- statements behind a mark: a list that opens under the chart ---------- */
  function counterpartLine(r) {
    const other = r._v === 'd' ? 'Today' : 'In the draft', list = members(r);
    if (list) return `<span class="cc-dl-o"><b>${other}, across ${words(list.length)}:</b> ${list.map((o) => esc(o.t)).join(' · ')}</span>`;
    const o = r.m && byId[r.m]; if (!o) return '';
    const close = r.b === 'kept' || r.b === 'reworked';
    return `<span class="cc-dl-o"><b>${close ? other : 'Closest ' + other.toLowerCase()}:</b> ${esc(o.t)} <i>(${esc(stageText(o))})</i></span>`;
  }
  function drill(hostId, title, rows) {
    if (!hostId) { document.querySelectorAll('.cc-drill').forEach((x) => x.remove()); return; }
    const host = $(hostId), sec = host.closest('section');
    sec.querySelectorAll('.cc-drill').forEach((x) => x.remove());
    const box = document.createElement('div'); box.className = 'cc-drill'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', title);
    let lim = 40;
    const render = () => {
      const shown = rows.slice(0, lim);
      box.innerHTML = `<div class="cc-dhead"><p><b>${esc(title)}</b> · ${n0(rows.length)} statement${rows.length === 1 ? '' : 's'}</p><span>${rows.length ? '<button type="button" class="cc-btn cc-close cc-csv">Download CSV</button> ' : ''}<button type="button" class="cc-btn cc-close" aria-label="Close this list">Close</button></span></div>`
        + (rows.length ? `<ol class="cc-dl">${shown.map((r) => `<li><span class="cc-badge"><i class="cc-sw ${r.b || 'new'}"></i>${BL[r.b] || ''}${r._v === 'c' ? ' · today' : ' · draft'}</span><span class="cc-dl-t">${esc(r.t)}</span><span class="cc-meta">${esc(stageText(r))}${r.st && r.st !== '(general)' ? ' · ' + esc(r.st) : ''}</span>${counterpartLine(r)}</li>`).join('')}</ol>` : '<p class="cc-empty">No statements.</p>')
        + (rows.length > lim ? `<button type="button" class="cc-btn cc-dmore">Show all ${n0(rows.length)}</button>` : '');
      box.querySelector('.cc-close:not(.cc-csv)').addEventListener('click', () => { box.remove(); host.focus && host.focus(); });
      const cv = box.querySelector('.cc-csv'); if (cv) cv.addEventListener('click', () => X.csv(title, statementsTable(rows)));
      const more = box.querySelector('.cc-dmore'); if (more) more.addEventListener('click', () => { lim = rows.length; render(); });
    };
    render();
    window.CCbars.foot(host).after(box);
    const r = box.getBoundingClientRect(); if (r.top > innerHeight - 80) box.scrollIntoView({behavior: 'smooth', block: 'nearest'});
  }

  /* ---------- print a section, or save it as a slide (1920 x 1080 PNG, as the Ofsted Explorer's slides) ---------- */
  function tools() {
    document.querySelectorAll('#cc-main section.ax-card:not(#feedback)').forEach((sec) => {
      if (sec.querySelector(':scope > .cc-tools') || sec.classList.contains('cc-method')) return;
      const t = document.createElement('div'); t.className = 'cc-tools noprint';
      t.innerHTML = '<button type="button" class="btn use" aria-label="Use this card: PowerPoint, picture, link or print">Use this</button>';
      t.addEventListener('click', async (e) => { const b = e.target.closest('button'); if (!b || !window.Look || b.disabled) return; b.disabled = true; b.textContent = 'Opening'; const h = sec.querySelector('h2'), q = document.createElement('button'); try { await Look.use({title: (h && h.textContent || document.title).trim(), source: 'DfE draft national curriculum of 30 November 2026 and the current programmes of study. Matching by Curriculum Explorer', name: (h && h.textContent || 'card').trim().slice(0, 60), table: null, png: () => slide(sec, q), print: () => printOne(sec)}); } finally { b.disabled = false; b.textContent = 'Use this'; } });
      if (sec.querySelector('.md-use')) return;          // its chart's own Use this holds the same choices, Print included
      t.className = 'cc-tools lk noprint'; sec.prepend(t);
    });
  }
  window.CCprint = printOne;
  /* ---------- statements with their match, as a table for a CSV ---------- */
  function statementsTable(rows) {
    const two = (t) => ({t, d: 2});
    return {cols: ['Curriculum', 'Statement', 'Stage', 'Strand', 'Match', 'Counterpart in the other curriculum', 'Counterpart stage'].map((t) => ({t})).concat(two('Meaning (0 to 1)'), two('Wording (0 to 1)')), rows: rows.map((r) => {
      const list = members(r), o = r.m ? byId[r.m] : null, close = r.b === 'kept' || r.b === 'reworked';
      const cp = list ? list.map((x) => x.t).join(' | ') : o ? (close ? '' : 'Closest: ') + o.t : '';
      return {cells: [r._v === 'd' ? 'Draft' : 'Today', r.t, stageText(r), r.st && r.st !== '(general)' ? r.st : '', (BL[r.b] || '') + (list ? ' (set)' : ''), cp, list ? [...new Set(list.map(stageText))].join(' | ') : o ? stageText(o) : '', r.s != null && o ? r.s : null, r.x != null && o ? r.x : null]};
    })};
  }
  function printOne(sec) {
    document.body.classList.add('cc-print-one'); sec.classList.add('cc-print-target');
    const done = () => { document.body.classList.remove('cc-print-one'); sec.classList.remove('cc-print-target'); removeEventListener('afterprint', done); };
    addEventListener('afterprint', done);
    print();
    setTimeout(done, 1500);
  }
  const SERIF = '"Hanken Display",Arial,sans-serif', SANS = '"Hanken Grotesk", "Helvetica Neue", Arial, sans-serif';
  function svgImage(svgEl) {
    const clone = svgEl.cloneNode(true), src = svgEl.querySelectorAll('text'), dst = clone.querySelectorAll('text');
    src.forEach((t, i) => { const cs = getComputedStyle(t); ['fill', 'font-size', 'font-weight'].forEach((k) => dst[i].setAttribute(k, cs.getPropertyValue(k))); dst[i].setAttribute('font-family', SANS); });
    clone.setAttribute('xmlns', NS);
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
  }
  async function slide(sec, btn) {
    const W = 1920, H = 1080, M = 96, C = {ground: '#0B1A2E', ink: '#F5F1E8', muted: '#A8B5C8', brass: '#C9A24B', sheet: '#FFFFFF', text: '#0B1A2E', sub: '#55627A'};
    btn.disabled = true; const old = btn.textContent; btn.textContent = 'Drawing…';
    const back = window.CCbars.stage(sec), own = window.CCbars.chrome(sec);
    try {
      if (document.fonts) await Promise.all([`400 60px ${SERIF}`, `400 24px ${SANS}`, `600 24px ${SANS}`].map((f) => document.fonts.load(f).catch(() => null)));
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
      const font = (sz, w, fam) => { x.font = `${w || 400} ${sz}px ${fam || SANS}`; };
      const txt = (t, a, b, o) => { o = o || {}; font(o.size || 24, o.w, o.fam); x.fillStyle = o.fill || C.ink; x.textBaseline = 'top'; x.textAlign = o.align || 'left'; x.fillText(t, a, b); };
      const wrap = (t, sz, w, fam, max) => { font(sz, w, fam); const out = []; let cur = ''; String(t).split(/\s+/).forEach((wd) => { const tr = cur ? cur + ' ' + wd : wd; if (x.measureText(tr).width <= max || !cur) cur = tr; else { out.push(cur); cur = wd; } }); if (cur) out.push(cur); return out; };
      x.fillStyle = C.ground; x.fillRect(0, 0, W, H);
      const label = ['CURRICULUM EXPLORER', subjName().toUpperCase(), st.part ? partName().toUpperCase() : '', stageNum().toUpperCase()].filter(Boolean).join('  ·  ');
      txt(label, M, 56, {size: 22, w: 600, fill: C.brass});
      txt('mrkdltn.com/curriculum', W - M, 56, {size: 22, fill: C.muted, align: 'right'});
      const h2 = (sec.querySelector('h2') || {}).textContent || '';
      let sz = 60, lines = wrap(h2, sz, 400, SERIF, W - 2 * M);
      while (lines.length > 2 && sz > 40) { sz -= 4; lines = wrap(h2, sz, 400, SERIF, W - 2 * M); }
      lines.slice(0, 2).forEach((l, i) => txt(l + (i === 1 && lines.length > 2 ? '…' : ''), M, 100 + i * (sz + 10), {size: sz, fam: SERIF}));
      const top = 100 + Math.min(2, lines.length) * (sz + 10) + 30, bot = H - 110;
      x.fillStyle = C.sheet; x.fillRect(M, top, W - 2 * M, bot - top);
      const pad = 40, bx = M + pad, by = top + pad, bw = W - 2 * M - 2 * pad, bh = bot - top - 2 * pad;
      const svgs = [...sec.querySelectorAll('.cc-chart svg')].filter((v) => v.getBoundingClientRect().width > 0);
      const kpis = sec.querySelector('.ax-kpis'), take = sec.querySelector('.cc-take'), table = sec.querySelector('.cc-heat');
      if (svgs.length) {
        const ims = await Promise.all(svgs.map(svgImage));
        const gap = 40, each = (bw - gap * (ims.length - 1)) / ims.length;
        ims.forEach((im, i) => { const k = Math.min(each / im.width, bh / im.height, 2.2); x.drawImage(im, bx + i * (each + gap), by, im.width * k, im.height * k); });
      } else if (kpis) {
        const tiles = [...kpis.querySelectorAll('.ax-kpi')], tw = (bw - 24 * (tiles.length - 1)) / tiles.length,
          ds = tiles.map((t) => wrap(t.querySelector('.d').textContent, 20, 400, SANS, tw - 40).slice(0, 5)), th = 188 + 26 * Math.max(2, ...ds.map((l) => l.length));          // as tall as the longest note
        tiles.forEach((t, i) => {
          const tx = bx + i * (tw + 24); x.fillStyle = '#F6F3EC'; x.fillRect(tx, by, tw, th);
          txt(t.querySelector('.k').textContent, tx + 20, by + 20, {size: 22, fill: C.sub});
          txt(t.querySelector('.v').textContent, tx + 20, by + 64, {size: 76, fam: SERIF, fill: C.text});
          ds[i].forEach((l, j) => txt(l, tx + 20, by + 170 + j * 26, {size: 20, fill: C.sub}));
        });
        const read = sec.querySelector('.ax-reading');
        if (read) wrap(read.textContent, 26, 400, SANS, bw).slice(0, 6).forEach((l, j) => txt(l, bx, by + th + 50 + j * 38, {size: 26, fill: C.text}));
      } else if (take) {
        let yy = by;
        [...take.querySelectorAll('li')].forEach((li) => {
          if (yy > by + bh - 40) return;
          const ls = wrap(li.textContent, 24, 400, SANS, bw - 30);
          x.fillStyle = C.brass; x.fillRect(bx, yy + 10, 10, 10);
          ls.forEach((l) => { if (yy <= by + bh - 30) txt(l, bx + 30, yy, {size: 24, fill: C.text}); yy += 34; });
          yy += 12;
        });
      } else {
        const body = (table ? table.innerText : sec.innerText.replace(h2, '')).split('\n').map((t) => t.trim()).filter(Boolean).filter((t) => !own.has(t));
        let yy = by;
        body.forEach((t) => { wrap(t, 24, 400, SANS, bw).forEach((l) => { if (yy <= by + bh - 30) txt(l, bx, yy, {size: 24, fill: C.text}); yy += 32; }); });
      }
      txt('Sources: Draft national curriculum in England (2028), DfE, release ' + IDX.draft.release + '; National curriculum in England: programmes of study (gov.uk). Contains public sector information licensed under the OGL v3.0.', M, H - 86, {size: 18, fill: C.muted});
      txt(`The draft is out for consultation until ${CLOSES}. Matching by Curriculum Explorer: a reading of the texts, not a judgement.`, M, H - 58, {size: 18, fill: C.muted});
      const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
      const name = ['curriculum', st.s, st.part, st.ks.toLowerCase(), st.y.toLowerCase(), sec.dataset.tab].filter(Boolean).join('-') + '.png';
      const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) { alert('The slide could not be drawn in this browser.'); } finally { back(); }
    btn.disabled = false; btn.textContent = old;
  }

  /* ---------- the hero's texture: every statement of the draft, one mark each, by its match today ---------- */
  function texture() {
    const cv = $('cc-tex'); if (!cv || !IDX) return;
    const marks = [];
    IDX.families.forEach((f) => { ['kept', 'reworked', 'related', 'new'].forEach((k) => { for (let i = 0; i < (f.d[k] || 0); i++) marks.push(k); }); });
    const cell = 7, cols = 96, rows = Math.ceil(marks.length / cols);
    cv.width = cols * cell; cv.height = rows * cell;
    const x = cv.getContext('2d'), col = {kept: '#F5F1E8', reworked: '#A8B5C8', related: '#55627A', new: '#C9A24B'};
    marks.forEach((k, i) => { x.fillStyle = col[k]; x.fillRect((i % cols) * cell, Math.floor(i / cols) * cell, cell - 2, cell - 2); });
    cv.setAttribute('aria-hidden', 'true');
    cv.title = `${n0(marks.length)} statements of the draft, one mark each`;
  }

  /* ---------- Draft or today? A statement is shown; say which curriculum it comes from ---------- */
  const game = {right: 0, n: 0, cur: null, seen: new Set(), key: ''};
  function drawPlay() {
    const key = st.s + st.ks + st.y + st.part;
    if (game.key !== key) { game.key = key; game.right = 0; game.n = 0; game.cur = null; game.seen.clear(); }
    const F = figures();
    // carried-over statements read almost the same in both, so they are left out of the game
    const pool = F.d.filter((r) => r.b !== 'kept').concat(F.c.filter((r) => r.b !== 'kept'));
    const host = $('cc-play');
    $('cc-play-h').textContent = game.n ? `${n0(game.right)} right out of ${n0(game.n)}` : 'Can you tell the draft from today’s curriculum?';
    if (pool.length < 4) { host.innerHTML = '<p class="cc-empty">Too few statements here to play. Choose another key stage.</p>'; return; }
    if (!game.cur || !pool.includes(game.cur)) {
      const fresh = pool.filter((r) => !game.seen.has(r.id)); const from = fresh.length ? fresh : pool;
      game.cur = from[Math.floor(Math.random() * from.length)]; game.seen.add(game.cur.id); game.answered = false;
    }
    const r = game.cur;
    host.innerHTML = `<blockquote class="cc-q-st">${esc(r.t)}</blockquote>
      <p class="cc-q-meta">${esc(subjName())} · ${esc(stageText(r))}</p>
      <div class="cc-q-btns" role="group" aria-label="Which curriculum is this from?"><button type="button" class="cc-btn" data-v="c">Today’s curriculum</button><button type="button" class="cc-btn" data-v="d">The draft</button></div>
      <div class="cc-q-out" role="status"></div>`;
    host.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => {
      if (game.answered) return; game.answered = true; game.n++;
      const ok = b.dataset.v === r._v; if (ok) game.right++;
      host.querySelectorAll('[data-v]').forEach((x) => { x.disabled = true; x.classList.toggle('cc-right', x.dataset.v === r._v); x.classList.toggle('cc-wrong', x === b && !ok); });
      host.querySelector('.cc-q-out').innerHTML = `<p><b>${ok ? 'Right.' : 'Not this time.'}</b> It is from ${r._v === 'd' ? 'the draft' : 'today’s curriculum'} (${esc(stageText(r))}${r.st && r.st !== '(general)' ? ', ' + esc(r.st) : ''}). ${BL[r.b] ? 'Its match: ' + lc(BL[r.b]) + '.' : ''}</p>${counterpartLine(r) ? `<p>${counterpartLine(r)}</p>` : ''}<button type="button" class="cc-btn cc-next">Next statement</button>`;
      $('cc-play-h').textContent = `${n0(game.right)} right out of ${n0(game.n)}`;
      host.querySelector('.cc-next').addEventListener('click', () => { game.cur = null; drawPlay(); });
    }));
  }

  /* ---------- the bar under every chart: Chart / Table, Download and the source (/curriculum/bars.js) ---------- */
  const {cnt, pct: pcol, share, day} = window.CCbars;
  let X = null;
  function bars() {
    const links = [{text: 'How this page works', href: '#sec-method', go: (e) => { e.preventDefault(); jump('method'); }}];
    const src = () => `Draft national curriculum in England (2028), DfE, release ${IDX.draft.release} (${day(IDX.draft.commit_date)}); National curriculum in England: programmes of study (gov.uk, updated 2013 to 2021). Compared ${day(IDX.built)}.`;
    const place = () => [subjName(), st.part ? partName() : '', stageNum()].filter(Boolean).join(' · ');
    X = window.CCbars.make({file: () => ['curriculum', subjName(), st.part ? partName() : '', st.y ? ksLabel() : st.ks].filter(Boolean).join(' '), title: place, source: src, links, redraw: draw});
    X.add('cc-mix', 'match'); X.add('cc-words', 'words', {draw: wordsImage});
    X.list('cc-sbs', 'statements', {after: 'cc-count', data: () => statementsTable(st._side || [])});
    X.list('cc-gone', 'no-close-match', {after: $('cc-gone').previousElementSibling, data: () => statementsTable(st._gone || [])});
    X.add('cc-vol', 'by-key-stage', {hide: [$('cc-vol-m')]}); X.add('cc-matrix', 'key-stages'); X.add('cc-years', 'years');
    X.add('cc-build', 'building-on', {host: document.querySelector('.cc-pair')});
    X.add('cc-strands', 'strands'); X.add('cc-flow', 'strand-to-strand');
    const everyone = window.CCbars.make({file: () => 'curriculum all subjects', title: () => 'All subjects', source: src, links, redraw: draw}), put = X.put;
    everyone.list('cc-change', 'size-of-change', {data: changeTable}); everyone.list('cc-heat', 'shared-content', {data: sharedTable}); everyone.add('cc-size', 'subject-sizes');
    X.put = (id, fn) => { put(id, fn); everyone.put(id, fn); };
  }

  /* ---------- start ---------- */
  // the parts that move as the page sets itself up appear together once the first subject is drawn (curriculum.css, 11 December 2026)
  const ready = () => setTimeout(() => document.documentElement.classList.add('cc-ready'), 120);
  async function start() {
    sectionsNav();
    try { IDX = await getJSON('/curriculum/data/index.json'); }
    catch (e) { ready(); $('cc-loading').textContent = 'The comparison could not be loaded. Please reload the page.'; return; }
    controls(); bars();
    texture();
    await load().finally(ready);
    if (P.get('tab') && P.get('tab') !== 'overview') setTimeout(() => jump(P.get('tab')), 300);       // older links that named a tab
  }
  start();
})();
