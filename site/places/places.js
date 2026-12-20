/* Places Explorer: one school's places, pupils, applications and its local authority's forecast (20 December 2026).
   Data (scripts/build_places.py): core.json (England and every local authority by phase), sch/<urn % shards>.json (one school).
   Rules (docs/places-explorer-plan.md): no ranking of schools by demand; words, not verdicts; forecasts are the local
   authority's; fewer than 10 places offered in a year means no preference breakdown that year. Ink and slate only. Nothing animates. */
(function () {
  const INK = '#0B1A2E', MUTED = '#55627A', SLATE = '#8A94A6', GRID = '#EEF1F5';
  const SHARDS = 256;          // must match SHARDS in scripts/build_places.py and functions/places/school/[urn].js
  const PHASE = {P: 'primary', S: 'secondary'}, ENTRY = {R: 'reception', 7: 'Year 7', 9: 'Year 9'};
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
  const urnHere = () => { const m = location.pathname.match(/\/places\/school\/(\d{5,7})\/?$/); return m ? m[1] : new URLSearchParams(location.search).get('urn'); };

  const tip = $('ax-tip');
  const showTip = (ev, html) => { tip.innerHTML = html; tip.hidden = false; const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(ev.clientX + 12, innerWidth - r.width - 8)) + 'px';
    tip.style.top = (ev.clientY + 16 + r.height > innerHeight ? Math.max(8, ev.clientY - r.height - 12) : ev.clientY + 16) + 'px'; };
  const hideTip = () => { tip.hidden = true; };
  document.addEventListener('click', hideTip); addEventListener('scroll', hideTip, {passive: true});

  let C, S, urn, random = false;
  const say = 'A reading of the data, not a judgement on the school.';
  const X = AXtools.bars({file: () => (S ? S.n : ''), say, brand: {label: 'PLACES EXPLORER', site: 'mrkdltn.com/places', file: 'places'}});
  const src = {
    cap: () => 'Department for Education, School capacity, ' + C.release.capacity.release + ' (published ' + date(C.release.capacity.published) + ').',
    off: () => 'Department for Education, Primary and secondary school applications and offers, ' + C.release.offers.release + ' (published ' + date(C.release.offers.published) + ').'};
  src.both = () => src.cap() + ' ' + src.off();
  let mounted = false;
  const mount = () => { if (mounted) return; mounted = true;
    X.add('pl-apps', 'applications', {source: src.off});
    X.add('pl-cap', 'places-and-pupils', {source: src.cap});
    X.add('pl-fc', 'forecast', {source: src.cap, title: () => $('pl-fc-c').querySelector('h2').textContent});
    X.add('pl-near', 'schools-near-here', {from: 'pl-near', source: src.both}); };

  const finding = (h2, label, text) => { let k = h2.previousElementSibling; if (!k || !k.classList.contains('ax-kick')) { k = document.createElement('p'); k.className = 'ax-kick'; h2.before(k); }
    k.hidden = !text; k.textContent = label; h2.textContent = text || label; };
  const svg = (el, w, h, label) => { el.innerHTML = ''; return d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', label); };
  const key = (el, items) => { const k = document.createElement('div'); k.className = 'ax-key'; items.forEach((t) => { const s = document.createElement('span'); s.innerHTML = t; k.appendChild(s); }); el.appendChild(k); };
  const swatch = (color, dash) => `<i class="ln" style="border-top-color:${color}${dash ? ';border-top-style:dashed' : ''}"></i>`;

  /* a line chart over years: series [{name, pts: [[year, value or null]], color, dash, dots}] */
  function lines(el, series, o) {
    const W = width(el), narrow = W < 520, H = narrow ? 230 : 280, m = {t: 14, r: 16, b: 30, l: narrow ? 44 : 56};
    const all = series.flatMap((s) => s.pts), ys = all.map((p) => p[1]).filter((v) => v != null);
    const x0 = d3.min(all, (p) => p[0]), x1 = d3.max(all, (p) => p[0]);
    const x = d3.scaleLinear().domain([x0, x1]).range([m.l, W - m.r]);
    const top = d3.max(ys) || 1, y = d3.scaleLinear().domain([0, top * 1.08]).nice(5).range([H - m.b, m.t]);
    const g = svg(el, W, H, o.label);
    g.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', GRID);
    g.append('g').attr('font-size', 12).attr('fill', MUTED).selectAll('text').data(y.ticks(5)).join('text').attr('x', m.l - 8).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').text((v) => v.toLocaleString('en-GB'));
    const step = Math.max(1, Math.ceil((x1 - x0 + 1) / (narrow ? 5 : 9))), tx = d3.range(x0, x1 + 1).filter((v) => (v - x0) % step === 0 || v === x1);
    g.append('g').attr('font-size', 12).attr('fill', MUTED).selectAll('text').data(tx).join('text').attr('x', x).attr('y', H - 8).attr('text-anchor', 'middle').text((v) => (o.xfmt || ay)(v));
    if (o.gap) series.forEach((s) => o.gap.forEach((v) => { if (v > x0 && v < x1 && !s.pts.some((p) => p[0] === v)) { s.pts = s.pts.concat([[v, null]]).sort((a, b) => a[0] - b[0]); } }));          // a year with no figures breaks the line
    series.forEach((s) => {
      const ln = d3.line().defined((p) => p[1] != null && !(o.gap && o.gap.includes(p[0]))).x((p) => x(p[0])).y((p) => y(p[1]));
      g.append('path').attr('d', ln(s.pts)).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', s.w || 2.5).attr('stroke-dasharray', s.dash || null);
      if (s.dots !== false) g.append('g').selectAll('circle').data(s.pts.filter((p) => p[1] != null)).join('circle').attr('cx', (p) => x(p[0])).attr('cy', (p) => y(p[1])).attr('r', s.r || 3.5)
        .attr('fill', s.hollow ? '#fff' : s.color).attr('stroke', s.color).attr('stroke-width', 1.5);
    });
    // one target per year for the tooltip
    const yrs = [...new Set(all.map((p) => p[0]))].sort((a, b) => a - b);
    g.append('g').selectAll('rect').data(yrs).join('rect').attr('x', (v) => x(v) - (W - m.l - m.r) / Math.max(2, yrs.length) / 2).attr('width', (W - m.l - m.r) / Math.max(2, yrs.length)).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointerenter pointermove click', (ev, v) => { ev.stopPropagation(); showTip(ev, '<b>' + (o.xfmt || ay)(v) + '</b>' + series.map((s) => { const p = s.pts.find((q) => q[0] === v); return '<br>' + esc(s.name) + ': ' + (p && p[1] != null ? fmt(p[1]) : '–'); }).join('')); })
      .on('pointerleave', hideTip);
    key(el, series.map((s) => swatch(s.color, s.dash) + ' ' + esc(s.name)));
  }

  /* ---------- the summary ---------- */
  const lastOf = (a) => (a && a.length ? a[a.length - 1] : null);
  const capRows = () => (S.cap && S.cap[S.ph]) || [];
  const area = (ph) => ({la: (C.la[S.la] || {})[ph], eng: C.eng[ph]});
  const share = (row, a, b) => (row ? pc(row[a], row[b]) : null);
  function summary() {
    const ph = S.ph, cr = lastOf(capRows()), orow = lastOf(S.off || []), A = area(ph), cy = C.years.cap, oy = C.years.off;
    const curC = cr && cr[0] === cy ? cr : null, curO = orow && orow[0] === oy ? orow : null, full = curO && curO.length > 2;
    const ent = ENTRY[S.e] || 'entry';
    // heading: a finding
    let head = '';
    if (full && curO[5] != null) head = 'Named first by ' + plural(curO[5], 'applicant') + ' for ' + plural(curO[1], 'place');
    else if (curC && curC[4] > 0) head = plural(curC[4], 'unfilled place') + ' of ' + fmt(curC[1]);
    else if (curC && curC[3] > 0) head = plural(curC[3], 'pupil') + ' over capacity';
    finding($('pl-head'), full && curO[5] != null ? 'Entry in September ' + oy : 'Places in May ' + (cy + 1), head);
    // tiles
    const k = $('pl-kpis'); k.innerHTML = '';
    const tile = (label, v, d) => { const t = document.createElement('div'); t.className = 'ax-kpi'; t.innerHTML = `<div class="k">${esc(label)}</div><div class="v">${v}</div><div class="d">${d || ''}</div>`; k.appendChild(t); };
    if (curO) tile('Places offered, ' + ent + ', September ' + oy, fmt(curO[1]), 'on national offer day');
    if (full) {
      tile('Named it first', fmt(curO[5]), curO[1] ? (curO[5] / curO[1]).toFixed(1) + ' for each place offered' : '');
      tile('First choices offered a place', (pc(curO[2], curO[5]) ?? '–') + (curO[5] ? '%' : ''), fmt(curO[2]) + ' of ' + fmt(curO[5]));
    }
    if (curC) {
      tile('Pupils on roll, May ' + (cy + 1), fmt(curC[2]), 'for ' + plural(curC[1], 'place'));
      if (curC[3] > 0) tile('Pupils over capacity', fmt(curC[3]), pc(curC[3], curC[1]) + '% more pupils than places');
      else tile('Unfilled places', pc(curC[4], curC[1]) + '%', plural(curC[4], 'place'));
    }
    const sm = $('pl-small'); sm.hidden = !(curO && !full);
    if (curO && !full) sm.textContent = 'The school offered fewer than ' + C.small + ' places in September ' + oy + ', so how many applicants named it and how many first choices were offered a place are not shown.';
    // reading: beside its local authority and England, same phase
    const out = [], la = (C.la[S.la] || {}).n || 'its local authority', kind = PHASE[ph] + ' schools';
    if (curC) {
      const lr = A.la && lastOf(A.la.cap), er = A.eng && lastOf(A.eng.cap), me = curC[3] > 0 ? null : pc(curC[4], curC[1]);
      const lv = lr && lr[0] === cy ? share(lr, 3, 1) : null, ev = er && er[0] === cy ? share(er, 3, 1) : null;
      const rest = (lv != null ? lv + '% across ' + la + '’s ' + kind : '') + (ev != null ? (lv != null ? ' and ' : '') + ev + '% across England’s' + (lv != null ? '' : ' ' + kind) : '');
      out.push(me == null ? 'In May ' + (cy + 1) + ' the school had ' + plural(curC[3], 'more pupil', 'more pupils') + ' than places.' + (rest ? ' Unfilled places were ' + rest + '.' : '')
        : 'In May ' + (cy + 1) + ' ' + me + '% of the school’s places were unfilled' + (rest ? ', against ' + rest : '') + '.');
    }
    if (full && curO[5]) {
      const lo = A.la && lastOf(A.la.off), eo = A.eng && lastOf(A.eng.off);
      const lv = lo && lo[0] === oy ? share(lo, 2, 3) : null, ev = eo && eo[0] === oy ? share(eo, 2, 3) : null;
      out.push('For entry in September ' + oy + ', ' + pc(curO[2], curO[5]) + '% of the applicants who named it first were offered a place here' +
        (lv != null ? ', against ' + lv + '% at ' + la + '’s ' + kind : '') + (ev != null ? (lv != null ? ' and ' : ', against ') + ev + '% at England’s' + (lv != null ? '' : ' ' + kind) : '') + '.');
    }
    $('pl-reading').textContent = out.join(' ');
    $('pl-cmp').textContent = S.both ? 'The school also admits pupils at reception. This page follows its ' + ent + ' entry.' : '';
  }

  /* ---------- applications year by year ---------- */
  function apps() {
    const el = $('pl-apps'), rows = S.off || [];
    if (!rows.length) { $('pl-apps-c').hidden = true; X.put('pl-apps', null); return; }
    $('pl-apps-c').hidden = false;
    lines(el, [
      {name: 'Named it first', pts: rows.map((r) => [r[0], r.length > 2 ? r[5] : null]), color: INK},
      {name: 'Places offered', pts: rows.map((r) => [r[0], r[1]]), color: MUTED, dash: '6 4', hollow: true},
      {name: 'First choices offered a place', pts: rows.map((r) => [r[0], r.length > 2 ? r[2] : null]), color: SLATE, w: 2, r: 3},
    ], {label: 'Applications and offers at ' + S.n + ' for each year of entry since ' + rows[0][0], xfmt: (v) => String(v)});
    X.put('pl-apps', () => ({cols: [{t: 'Entry in September'}, {t: 'Places offered', d: 0}, {t: 'Named it first', d: 0}, {t: 'First choices offered a place', d: 0}, {t: 'Second choices offered', d: 0}, {t: 'Third choices offered', d: 0}, {t: 'Named it as any preference', d: 0}, {t: 'Applicants from another local authority', d: 0}],
      rows: rows.map((r) => ({cells: [String(r[0]), r[1], r.length > 2 ? r[5] : null, r.length > 2 ? r[2] : null, r.length > 2 ? r[3] : null, r.length > 2 ? r[4] : null, r.length > 2 ? r[6] : null, r.length > 2 ? r[7] : null]})),
      note: rows.some((r) => r.length <= 2) ? 'A dash: fewer than ' + C.small + ' places were offered that year, so preferences are not shown.' : ''}));
    const full = rows.filter((r) => r.length > 2 && r[5] != null), a = full[0], b = lastOf(full);
    $('pl-apps-r').textContent = a && b && a !== b ? 'In ' + b[0] + ', ' + plural(b[5], 'applicant') + ' named the school first for ' + plural(b[1], 'place') + '. In ' + a[0] + ' it was ' + fmt(a[5]) + ' for ' + plural(a[1], 'place') + '.' : '';
  }

  /* ---------- places and pupils ---------- */
  function places() {
    const el = $('pl-cap'), rows = capRows();
    if (!rows.length) { $('pl-cap-c').hidden = true; X.put('pl-cap', null); return; }
    $('pl-cap-c').hidden = false;
    lines(el, [
      {name: 'Pupils on roll', pts: rows.map((r) => [r[0], r[2]]), color: INK},
      {name: 'Places', pts: rows.map((r) => [r[0], r[1]]), color: MUTED, dash: '6 4', hollow: true},
    ], {label: 'Places and pupils on roll at ' + S.n + ' since ' + ay(rows[0][0]), gap: [2019]});
    X.put('pl-cap', () => ({cols: [{t: 'School year'}, {t: 'Places', d: 0}, {t: 'Pupils on roll', d: 0}, {t: 'Unfilled places', d: 0}, {t: 'Pupils over capacity', d: 0}],
      rows: rows.map((r) => ({cells: [ay(r[0]), r[1], r[2], r[4], r[3]]})), note: 'No figures were collected for 2019/20.'}));
    const a = rows[0], b = lastOf(rows);
    $('pl-cap-r').textContent = a !== b ? 'In May ' + (b[0] + 1) + ' the school had ' + plural(b[2], 'pupil') + ' for ' + plural(b[1], 'place') + '. In May ' + (a[0] + 1) + ' it had ' + fmt(a[2]) + ' for ' + plural(a[1], 'place') + '.' : '';
  }

  /* ---------- the planning area's forecast ---------- */
  function forecast() {
    const el = $('pl-fc'), pa = S.pa, ent = ENTRY[S.e] || 'entry-year';
    if (!pa || !pa.fc || !pa.fc.entry.length) { $('pl-fc-c').hidden = true; X.put('pl-fc', null); return; }
    $('pl-fc-c').hidden = false;
    const e = pa.fc.entry, t = pa.fc.total, first = e[0], last = lastOf(e), la = (C.la[S.la] || {}).n || 'the local authority';
    const word = S.e === 'R' ? 'Reception' : S.e === '9' ? 'Year 7' : 'Year 7';          // forecasts are published for reception and Year 7
    $('pl-fc-s').textContent = word + ' pupils in ' + pa.n + ', one of ' + la + '’s planning areas (groups of nearby schools it plans places for): the number counted in ' + ay(first[0]) + ' and the local authority’s forecast for each year to ' + ay(last[0]) + '. The forecast is for the area, not for this school.';
    lines(el, [
      {name: 'Counted (' + ay(first[0]) + ')', pts: e.slice(0, 1), color: INK, r: 5},
      {name: 'Forecast by ' + la, pts: e, color: INK, dash: '5 4', hollow: true},
    ], {label: word + ' pupils in ' + pa.n + ', counted and forecast'});
    const ch = pc(last[1] - first[1], first[1]), E = (C.eng[S.ph] || {}).fc, ee = E && E.entry, e0 = ee && ee.find((r) => r[0] === first[0]), e1 = ee && ee.find((r) => r[0] === last[0]);
    const ech = e0 && e1 ? pc(e1[1] - e0[1], e0[1]) : null, dir = (v) => (v === 0 ? 'about the same number' : Math.abs(v) + '% ' + (v < 0 ? 'fewer' : 'more'));
    finding($('pl-fc-c').querySelector('h2'), 'What the local authority forecasts', ch == null ? '' : (ch === 0 ? 'About as many ' : Math.abs(ch) + '% ' + (ch < 0 ? 'fewer ' : 'more ')) + word.toLowerCase().replace('year', 'Year') + ' pupils forecast by ' + ay(last[0]));
    $('pl-fc-r').textContent = la + ' forecasts ' + fmt(last[1]) + ' ' + word.toLowerCase().replace('year', 'Year') + ' pupils in ' + pa.n + ' in ' + ay(last[0]) + ', against ' + fmt(first[1]) + ' counted in ' + ay(first[0]) + ': ' + dir(ch) + '.' +
      (ech != null ? ' Across England, local authorities forecast ' + dir(ech) + ' over the same years.' : '');
    X.put('pl-fc', () => ({cols: [{t: 'School year'}, {t: word + ' pupils', d: 0}, {t: 'All ' + PHASE[S.ph] + ' pupils', d: 0}, {t: 'Figure'}],
      rows: e.map((r, i) => ({cells: [ay(r[0]), r[1], (t.find((q) => q[0] === r[0]) || [])[1] ?? null, i ? 'Forecast by ' + la : 'Counted']}))}));
  }

  /* ---------- schools near here: the school, then the rest alphabetically ---------- */
  function nearby() {
    const tb = $('pl-near'), near = S.near || [], oy = C.years.off, cy = C.years.cap;
    if (!near.length) { $('pl-near-c').hidden = true; return; }
    $('pl-near-c').hidden = false;
    const cr = capRows().find((r) => r[0] === cy), orow = (S.off || []).find((r) => r[0] === oy);
    const me = [+urn, S.n, null, cr ? cr[1] : null, cr ? cr[2] : null, orow ? orow[1] : null, orow && orow.length > 2 ? orow[5] : null];
    const list = [me].concat(near.slice().sort((a, b) => a[1].localeCompare(b[1])));
    const spare = (r) => (r[3] == null || r[4] == null ? '–' : r[4] > r[3] ? 'Over by ' + fmt(r[4] - r[3]) : fmt(r[3] - r[4]));
    tb.innerHTML = '<thead><tr><th scope="col">School</th><th scope="col" class="n">Distance</th><th scope="col" class="n">Places</th><th scope="col" class="n">Pupils</th><th scope="col" class="n">Unfilled</th><th scope="col" class="n">Places offered ' + oy + '</th><th scope="col" class="n">Named it first ' + oy + '</th></tr></thead>' +
      '<tbody>' + list.map((r, i) => `<tr${i ? '' : ' class="me"'}><th scope="row">${i ? `<a href="${href(r[0])}">${esc(r[1])}</a>` : esc(r[1])}</th><td class="n">${r[2] == null ? '–' : r[2].toFixed(1) + ' km'}</td><td class="n">${fmt(r[3])}</td><td class="n">${fmt(r[4])}</td><td class="n">${spare(r)}</td><td class="n">${fmt(r[5])}</td><td class="n">${r[6] == null ? '–' : fmt(r[6])}</td></tr>`).join('') + '</tbody>';
    $('pl-near-s').textContent = 'The ' + near.length + ' ' + PHASE[S.ph] + ' schools nearest to this one in a straight line, after the school itself, in alphabetical order. Places and pupils are for May ' + (cy + 1) + '; places offered and first preferences for entry in September ' + oy + '. A dash for first preferences: fewer than ' + C.small + ' places were offered, or the school did not admit that year.';
  }

  /* ---------- the page ---------- */
  function draw() { if (!S) return; apps(); places(); forecast(); }
  let t = null; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 150); }); addEventListener('ax-redraw', draw);

  function show(u, rec) {
    urn = String(u); S = rec;
    $('pl-missing').hidden = true; $('pl-body').hidden = false;
    const h1 = $('pl-name'); h1.textContent = S.n;
    h1.dataset.carryPlace = cap1(PHASE[S.ph] || '') + ' school' + (S.lan ? ' · ' + S.lan : '');
    $('pl-meta').textContent = [cap1(PHASE[S.ph] || 'state-funded') + ' school', S.lan, [S.town, S.pc].filter(Boolean).join(' ')].filter(Boolean).join(' · ') + (S.open ? '' : '. Closed, or open under a new school number, since these figures.');
    $('pl-switch').hidden = false; $('pl-switch-a').href = window.AXsearch ? AXsearch.href(urn) : '/attendance/school/' + urn + '/';
    $('pl-hint').hidden = !random;
    document.title = S.n + ': places · Places Explorer · mrkdltn.com';
    mount(); summary(); nearby(); draw();
    $('pl-src-c').textContent = C.release.capacity.release + ', published ' + date(C.release.capacity.published);
    $('pl-src-o').textContent = C.release.offers.release + ', published ' + date(C.release.offers.published);
    if (window.AXready) AXready();
  }
  const cap1 = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const shards = new Map(), school = (u) => { const k = (+u) % SHARDS; if (!shards.has(k)) shards.set(k, d3.json('/places/data/sch/' + k + '.json')); return shards.get(k).then((j) => j[u] || null); };
  let opens = null;
  const another = () => (opens || (opens = d3.json('/places/data/open.json'))).then((list) => list[Math.floor(Math.random() * list.length)]);
  function open(u, rand) {
    random = !!rand;
    return school(u).catch(() => null).then((rec) => {
      if (!rec) { $('pl-body').hidden = true; const m = $('pl-missing'); m.hidden = false; m.textContent = 'No school with the number ' + u + ' is in the DfE’s school capacity or admissions files. Search above for any school.'; if (window.AXready) AXready(); return; }
      show(u, rec);
    });
  }
  function go(u) { if (location.pathname.startsWith('/places/school/') || local) location.href = href(u); else location.href = href(u); }

  d3.json('/places/data/core.json').then((core) => {
    C = core;
    const u = urnHere();
    if (u) open(u); else another().then((r) => open(r, true));
    AXsearch($('pl-q'), $('pl-list'), (r) => go(r.urn));
    $('pl-another').addEventListener('click', () => another().then((r) => { if (location.pathname === '/places/' || location.pathname === '/places/index.html') open(r, true); else location.href = href(r); }));
  }).catch((e) => { console.error(e); const m = $('pl-missing'); m.hidden = false; m.textContent = 'The figures could not be loaded. Please try again.'; if (window.AXready) AXready(); });
})();
