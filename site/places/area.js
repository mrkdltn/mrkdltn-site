/* Places Explorer: one area's places, pupils, applications and forecast (England, a region, a local authority, a planning
   area or a constituency), its schools and its areas. Data (scripts/build_places.py): core.json (England, regions and local
   authorities by phase), la/<code>.json (a local authority's planning areas, schools and map), pcon/<code>.json (a
   constituency's figures, schools and outline), pa.json (each planning area's local authority).
   Rules (docs/places-explorer-plan.md): schools are listed alphabetically and never ranked by demand; areas may be ordered
   but are listed alphabetically here; forecasts are the local authorities'; no preference share where fewer than 10 places
   were offered. Ink and slate only; nothing animates. */
(function () {
  const {INK, MUTED, SLATE, PALE, BRASS, $, fmt, pc, ay, plural, date, width, esc, href, ahref, cap1, lastOf, showTip, hideTip, finding, svg, key, lines} = PL;
  const PHASE = {P: 'primary', S: 'secondary'}, ENT = {P: 'reception', S: 'Year 7'};
  const KIND = {e: 'England', r: 'Region', a: 'Local authority', p: 'Planning area', c: 'Constituency'};
  const KINDS = {r: 'regions', a: 'local authorities', p: 'planning areas', c: 'constituencies'};
  const q = new URLSearchParams(location.search), england = /^\/places\/england\//.test(location.pathname);
  let k = england ? 'e' : (KIND[q.get('k')] ? q.get('k') : 'a'), id = k === 'e' ? 'E92000001' : q.get('id') || '', ph = q.get('ph') === 'S' ? 'S' : 'P', random = false;
  let C, L = null, P = null, PA = null, G = null, name = '';
  const say = 'A reading of the data, not a judgement.';
  const X = AXtools.bars({file: () => name, say, brand: {label: 'PLACES EXPLORER', site: 'mrkdltn.com/places', file: 'places'}});
  const src = {
    cap: () => 'Department for Education, School capacity, ' + C.release.capacity.release + ' (published ' + date(C.release.capacity.published) + ').',
    off: () => 'Department for Education, Primary and secondary school applications and offers, ' + C.release.offers.release + ' (published ' + date(C.release.offers.published) + ').'};
  src.both = () => src.cap() + ' ' + src.off();
  let mounted = false;
  const mount = () => { if (mounted) return; mounted = true;
    X.add('pa-apps', 'first-preferences', {source: src.off});
    X.add('pa-cap', 'places-and-pupils', {source: src.cap});
    X.add('pa-unf', 'unfilled-places', {source: src.cap});
    X.add('pa-fc', 'forecast', {source: src.cap, title: () => $('pa-fc-c').querySelector('h2').textContent});
    X.add('pa-map', 'school-map', {source: src.both});
    X.add('pa-sch', 'schools', {from: 'pa-sch', source: src.both});
    X.add('pa-pas', 'planning-areas', {from: 'pa-pas', source: src.both});
    X.add('pa-hex', 'local-authority-map', {source: src.cap});
    X.add('pa-las', 'areas', {from: 'pa-las', source: src.both});
    X.add('pa-all', 'local-authorities', {from: 'pa-all', source: src.both}); };

  /* ---------- figures ---------- */
  const show = (id_, on) => { $(id_).hidden = !on; };
  const unf = (r) => (r ? pc(r[3], r[1]) : null);          // cap row: [year, places, pupils, unfilled, over, schools, a quarter or more empty]
  const fpo = (o) => (o && o[1] >= C.small && o[3] ? pc(o[2], o[3]) : null);          // off row: [year, offered, first choices offered, named first, schools]
  const at = (rows, y) => (rows || []).find((r) => r[0] === y) || null;
  const phOf = () => (k === 'p' ? PA.ph : ph);
  const eng = () => C.eng[phOf()];
  const parent = () => (k === 'p' ? [(C.la[L.code] || {})[PA.ph], C.la[L.code].n] : k === 'a' && C.la[id].r && C.reg[C.la[id].r] ? [C.reg[C.la[id].r][ph], C.reg[C.la[id].r].n] : null);
  const fcChange = (f) => { const e = f && f.entry; if (!e || e.length < 2) return null; const a = e[0], b = lastOf(e); return {a, b, ch: pc(b[1] - a[1], a[1])}; };
  const dir = (v) => (v === 0 ? 'about the same number of' : Math.abs(v) + '% ' + (v < 0 ? 'fewer' : 'more'));

  function summary() {
    const cy = C.years.cap, oy = C.years.off, r = at(G.cap, cy), o = at(G.off, oy), E = eng(), er = at(E.cap, cy), eo = at(E.off, oy), par = parent();
    const kind = PHASE[phOf()] + ' schools', where = k === 'p' ? 'the ' + kind + ' in this planning area' : esc(name) + '’s ' + kind, pr = par && par[0] ? at(par[0].cap, cy) : null, po = par && par[0] ? at(par[0].off, oy) : null;
    const u = unf(r);
    finding($('pa-head'), 'Places in May ' + (cy + 1), u == null ? '' : u + '% of ' + PHASE[phOf()] + ' places unfilled in May ' + (cy + 1));
    const kp = $('pa-kpis'); kp.innerHTML = '';
    const tile = (label, v, d) => { const t = document.createElement('div'); t.className = 'ax-kpi'; t.innerHTML = `<div class="k">${esc(label)}</div><div class="v">${v}</div><div class="d">${d || ''}</div>`; kp.appendChild(t); };
    if (r) {
      tile('Places, May ' + (cy + 1), fmt(r[1]), 'in ' + plural(r[5], PHASE[phOf()] + ' school'));
      tile('Pupils on roll', fmt(r[2]), '');
      tile('Unfilled places', u + '%', plural(r[3], 'place'));
      tile('Schools a quarter or more empty', fmt(r[6]), 'of ' + fmt(r[5]));
      if (r[4]) tile('Pupils over capacity', fmt(r[4]), 'added up school by school');
    }
    const f = fpo(o);
    if (f != null) tile('First preferences offered, ' + oy, f + '%', fmt(o[2]) + ' of ' + fmt(o[3]) + ' who named a school here first');
    const fc = fcChange(G.fc);
    if (fc) tile(cap1(ENT[phOf()]) + ' pupils forecast, ' + ay(fc.b[0]), fmt(fc.b[1]), (fc.ch === 0 ? 'about the same as' : Math.abs(fc.ch) + '% ' + (fc.ch < 0 ? 'fewer than' : 'more than')) + ' in ' + ay(fc.a[0]));
    const out = [];
    if (r && k !== 'e') {
      const pu = unf(pr), eu = unf(er);
      out.push('In May ' + (cy + 1) + ', ' + u + '% of places at ' + where + ' were unfilled, against ' +
        (pu != null ? pu + '% across ' + esc(par[1]) + ' and ' : '') + eu + '% across England.');
    } else if (r) {
      const first = G.cap.find((x) => x[1] && x[2]), most = Math.max(...G.cap.map((x) => x[3]));
      out.push('In May ' + (cy + 1) + ', ' + plural(r[3], 'place') + ' at England’s ' + kind + ' were unfilled, ' + u + '% of the total' + (r[3] === most ? ', the most since ' + ay(first[0]) : '') + '. ' + fmt(r[6]) + ' of ' + fmt(r[5]) + ' schools had a quarter or more of their places unfilled.');
    }
    if (f != null) {
      const pf = fpo(po), ef = fpo(eo);
      out.push('For entry in September ' + oy + ', ' + f + '% of applicants who named one of ' + (k === 'e' ? 'England’s ' + kind : k === 'p' ? 'these schools' : 'its ' + kind) + ' first were offered a place there' +
        (k !== 'e' ? ', against ' + (pf != null ? pf + '% across ' + esc(par[1]) + ' and ' : '') + ef + '% across England' : '') + '.');
    } else if (o) out.push('Its schools offered fewer than ' + C.small + ' places for entry in September ' + oy + ', so the share of first preferences offered is not given.');
    $('pa-reading').innerHTML = out.join(' ');
    // where this area sits
    const up = [];
    if (k === 'p') up.push('<a href="' + ahref('a', L.code, PA.ph) + '">' + esc(L.n) + '</a>');
    if (k === 'a' && C.la[id].r) up.push('<a href="' + ahref('r', C.la[id].r, ph) + '">' + esc(C.reg[C.la[id].r].n) + '</a>');
    if (k !== 'e') up.push('<a href="' + ahref('e', '', phOf()) + '">England</a>');
    $('pa-up').innerHTML = up.length ? 'The same figures for ' + up.join(' · ') : '';
  }

  /* ---------- charts over time ---------- */
  function apps() {
    const rows = G.off || [], E = eng(), par = parent();
    if (!rows.length) { show('pa-apps-c', false); X.put('pa-apps', null); return; }
    show('pa-apps-c', true);
    const s = [{name: name, pts: rows.map((r) => [r[0], fpo(r)]), color: INK}];
    if (par && par[0]) s.push({name: par[1], pts: (par[0].off || []).map((r) => [r[0], fpo(r)]), color: MUTED, dash: '6 4', hollow: true});
    if (k !== 'e') s.push({name: 'England', pts: (E.off || []).map((r) => [r[0], fpo(r)]), color: SLATE, w: 2, r: 3});
    $('pa-apps-s').textContent = 'For each year of entry since ' + rows[0][0] + ': of the applicants who named one of the area’s ' + PHASE[phOf()] + ' schools as their first preference, the share offered a place there on national offer day.';
    lines($('pa-apps'), s, {label: 'Share of first preferences offered at ' + name + ', each year of entry', xfmt: String, yfmt: (v) => v + '%', tfmt: (v) => v + '%', max: 100});
    X.put('pa-apps', () => ({cols: [{t: 'Entry in September'}, {t: 'Places offered', d: 0}, {t: 'Named a school here first', d: 0}, {t: 'Offered their first preference', d: 0}, {t: 'Share offered (%)', d: 0}, {t: 'England (%)', d: 0}],
      rows: rows.map((r) => ({cells: [String(r[0]), r[1], r[1] >= C.small ? r[3] : null, r[1] >= C.small ? r[2] : null, fpo(r), fpo(at(E.off, r[0]))]}))}));
    const a = rows.find((r) => fpo(r) != null), b = lastOf(rows);
    $('pa-apps-r').textContent = a && b && a !== b && fpo(b) != null ? 'For entry in ' + b[0] + ', ' + fpo(b) + '% of first preferences were offered; for entry in ' + a[0] + ', ' + fpo(a) + '%.' : '';
  }
  function places() {
    const rows = G.cap || [];
    if (!rows.length) { show('pa-cap-c', false); show('pa-unf-c', false); X.put('pa-cap', null); X.put('pa-unf', null); return; }
    show('pa-cap-c', true); show('pa-unf-c', true);
    $('pa-cap-s').textContent = 'Places (the capacity of the buildings) and pupils on roll at the area’s ' + PHASE[phOf()] + ' schools in May of each school year since ' + ay(rows[0][0]) + ', for the schools in the area today. No figures were collected for 2019/20.';
    lines($('pa-cap'), [{name: 'Pupils on roll', pts: rows.map((r) => [r[0], r[2]]), color: INK}, {name: 'Places', pts: rows.map((r) => [r[0], r[1]]), color: MUTED, dash: '6 4', hollow: true}],
      {label: 'Places and pupils at ' + name + ' since ' + ay(rows[0][0]), gap: [2019]});
    X.put('pa-cap', () => ({cols: [{t: 'School year'}, {t: 'Places', d: 0}, {t: 'Pupils on roll', d: 0}, {t: 'Unfilled places', d: 0}, {t: 'Pupils over capacity', d: 0}, {t: 'Schools', d: 0}, {t: 'Schools a quarter or more empty', d: 0}],
      rows: rows.map((r) => ({cells: [ay(r[0]), r[1], r[2], r[3], r[4], r[5], r[6]]})), note: 'No figures were collected for 2019/20.'}));
    const a = rows[0], b = lastOf(rows);
    $('pa-cap-r').textContent = a !== b ? 'In May ' + (b[0] + 1) + ' there were ' + fmt(b[2]) + ' pupils for ' + plural(b[1], 'place') + '; in May ' + (a[0] + 1) + ', ' + fmt(a[2]) + ' for ' + plural(a[1], 'place') + '.' : '';
    const E = eng(), par = parent(), s = [{name: name, pts: rows.map((r) => [r[0], unf(r)]), color: INK}];
    if (par && par[0]) s.push({name: par[1], pts: par[0].cap.map((r) => [r[0], unf(r)]), color: MUTED, dash: '6 4', hollow: true});
    if (k !== 'e') s.push({name: 'England', pts: E.cap.map((r) => [r[0], unf(r)]), color: SLATE, w: 2, r: 3});
    $('pa-unf-s').textContent = 'Unfilled places as a share of all places, worked out school by school, in May of each school year.';
    lines($('pa-unf'), s, {label: 'Share of places unfilled at ' + name + ' since ' + ay(rows[0][0]), gap: [2019], yfmt: (v) => v + '%', tfmt: (v) => v + '%'});
    X.put('pa-unf', () => ({cols: [{t: 'School year'}, {t: 'Unfilled places (%)', d: 0}].concat(k !== 'e' ? [{t: 'England (%)', d: 0}] : []),
      rows: rows.map((r) => ({cells: [ay(r[0]), unf(r)].concat(k !== 'e' ? [unf(at(E.cap, r[0]))] : [])}))}));
    const lo = rows.reduce((m, r) => (unf(r) < unf(m) ? r : m), rows[0]);
    $('pa-unf-r').textContent = lo !== b ? 'The share was lowest in ' + ay(lo[0]) + ', at ' + unf(lo) + '%, and was ' + unf(b) + '% in ' + ay(b[0]) + '.' : 'The share was ' + unf(b) + '% in ' + ay(b[0]) + ', the lowest since ' + ay(a[0]) + '.';
  }
  function forecast() {
    const f = G.fc, ent = ENT[phOf()];
    if (!f || !f.entry || f.entry.length < 2) { show('pa-fc-c', false); X.put('pa-fc', null); return; }
    show('pa-fc-c', true);
    const e = f.entry, t = f.total || [], a = e[0], b = lastOf(e), by = {e: 'local authorities', r: 'its local authorities', a: name, p: L && L.n}[k];
    finding($('pa-fc-c').querySelector('h2'), 'What the local authorities forecast', (fcChange(f).ch === 0 ? 'About as many ' : Math.abs(fcChange(f).ch) + '% ' + (fcChange(f).ch < 0 ? 'fewer ' : 'more ')) + ent + ' pupils forecast by ' + ay(b[0]));
    $('pa-fc-s').textContent = cap1(ent) + ' pupils' + (k === 'p' ? ' in this planning area' : '') + ': the number counted in ' + ay(a[0]) + ' and the forecast for each year to ' + ay(b[0]) + ', made by ' + by + (k === 'e' || k === 'r' ? ' and added together' : '') + '.';
    lines($('pa-fc'), [{name: 'Counted (' + ay(a[0]) + ')', pts: e.slice(0, 1), color: INK, r: 5}, {name: 'Forecast', pts: e, color: INK, dash: '5 4', hollow: true}], {label: cap1(ent) + ' pupils in ' + name + ', counted and forecast'});
    const tc = t.length > 1 ? pc(lastOf(t)[1] - t[0][1], t[0][1]) : null;
    $('pa-fc-r').textContent = 'The forecast is ' + fmt(b[1]) + ' ' + ent + ' pupils in ' + ay(b[0]) + ', against ' + fmt(a[1]) + ' counted in ' + ay(a[0]) + ': ' + dir(fcChange(f).ch) + '.' +
      (tc != null ? ' For all ' + PHASE[phOf()] + ' year groups together it is ' + dir(tc) + ' pupils by ' + ay(lastOf(t)[0]) + '.' : '');
    X.put('pa-fc', () => ({cols: [{t: 'School year'}, {t: cap1(ent) + ' pupils', d: 0}, {t: 'All ' + PHASE[phOf()] + ' pupils', d: 0}, {t: 'Figure'}],
      rows: e.map((r, i) => ({cells: [ay(r[0]), r[1], (t.find((x) => x[0] === r[0]) || [])[1] ?? null, i ? 'Forecast' : 'Counted']}))}));
  }

  /* ---------- schools: a map and an alphabetical table ---------- */
  // school row: [urn, name, phase, planning area, x, y, places, pupils, offered, named first, first choices offered, open]
  const mine = () => (k === 'e' || k === 'r' ? [] : k === 'p' ? L.sch.filter((s) => s[3] === id && s[2] === PA.ph) : (k === 'a' ? L : P).sch.filter((s) => s[2] === ph));
  const spare = (s) => (s[6] == null || s[7] == null ? '–' : s[7] > s[6] ? 'Over by ' + fmt(s[7] - s[6]) : fmt(s[6] - s[7]));
  function schoolMap() {
    const src_ = k === 'c' ? P : L, el = $('pa-map');
    if (!src_ || !src_.map) { show('pa-map-c', false); X.put('pa-map', null); return; }
    show('pa-map-c', true);
    const M = src_.map, W = Math.min(width(el), 720), sc = (W - 8) / M.w, Hh = Math.min(M.h * sc + 8, 640), s2 = Math.min(sc, (Hh - 8) / M.h), H = M.h * s2 + 8;
    const g = svg(el, W, H, 'Map of the ' + PHASE[phOf()] + ' schools in ' + name);
    const pt = (x, y) => [4 + x * s2, H - 4 - y * s2];
    const path = (r) => 'M' + d3.range(0, r.length, 2).map((i) => pt(r[i], r[i + 1]).map((v) => v.toFixed(1)).join(',')).join('L') + 'Z';
    g.append('g').selectAll('path').data(M.rings).join('path').attr('d', path).attr('fill', '#F6F7F9').attr('stroke', '#D5DAE2').attr('stroke-width', 0.8);
    const here = mine(), others = k === 'p' ? L.sch.filter((s) => s[2] === PA.ph && s[3] !== id && s[4] != null) : [];
    const r = (s) => Math.max(2.5, Math.sqrt((s[6] || s[7] || 100) / 100) * 2.2 * Math.min(1.6, Math.max(0.8, W / 600)));
    g.append('g').selectAll('circle').data(others).join('circle').attr('cx', (s) => pt(s[4], s[5])[0]).attr('cy', (s) => pt(s[4], s[5])[1]).attr('r', r).attr('fill', PALE).attr('fill-opacity', 0.7);
    const dots = here.filter((s) => s[4] != null);
    g.append('g').selectAll('circle').data(dots).join('circle').attr('cx', (s) => pt(s[4], s[5])[0]).attr('cy', (s) => pt(s[4], s[5])[1]).attr('r', r)
      .attr('fill', SLATE).attr('fill-opacity', 0.75).attr('stroke', INK).attr('stroke-width', 0.6).style('cursor', 'pointer')
      .on('pointerenter pointermove', (ev, s) => showTip(ev, '<b>' + esc(s[1]) + '</b><br>' + fmt(s[7]) + ' pupils, ' + fmt(s[6]) + ' places'))
      .on('pointerleave', hideTip)
      .on('click', (ev, s) => { ev.stopPropagation(); hideTip(); const p = el.querySelector('.pl-picked') || el.appendChild(Object.assign(document.createElement('p'), {className: 'ax-sub ax-keep pl-picked'}));
        p.innerHTML = '<b>' + esc(s[1]) + '</b>: ' + fmt(s[7]) + ' pupils for ' + fmt(s[6]) + ' places in May ' + (C.years.cap + 1) + (s[9] != null ? '; named first by ' + fmt(s[9]) + ' for ' + fmt(s[8]) + ' places offered in ' + C.years.off : '') + '. <a href="' + href(s[0]) + '">Open its page</a>'; });
    key(el, [`<i style="background:${SLATE};border-radius:50%"></i>${k === 'p' ? 'A school in this planning area' : 'A ' + PHASE[phOf()] + ' school'}`].concat(k === 'p' ? [`<i style="background:${PALE};border-radius:50%"></i>Other ${PHASE[phOf()]} schools in ${esc(L.n)}`] : []).concat(['A larger dot is a larger school', 'Outlines: Office for National Statistics, OGL v3.0. Contains OS data © Crown copyright and database right 2024']));
    $('pa-map-s').textContent = 'Each dot is one of the ' + PHASE[phOf()] + ' schools' + (k === 'p' ? ' in this planning area, with the rest of ' + L.n + '’s in pale grey,' : '') + ' where it stands, over the outlines of ' + (k === 'c' ? 'the constituency' : 'the wards') + '. Dots are all one colour: the map shows where schools are, not how full they are. Tap a dot to name the school.' + (dots.length < here.length ? ' ' + plural(here.length - dots.length, 'school') + ' with no location on record ' + (here.length - dots.length === 1 ? 'is' : 'are') + ' not shown.' : '');
    X.put('pa-map', () => ({cols: [{t: 'School'}, {t: 'Places', d: 0}, {t: 'Pupils on roll', d: 0}], rows: here.map((s) => ({cells: [s[1], s[6], s[7]]}))}));
  }
  let allRows = false;
  function schoolTable() {
    const tb = $('pa-sch'), list = mine(), oy = C.years.off, cy = C.years.cap, more = $('pa-sch-more');
    if (!list.length) { show('pa-sch-c', false); return; }
    show('pa-sch-c', true);
    tb.innerHTML = '<thead><tr><th scope="col">School</th><th scope="col" class="n">Places</th><th scope="col" class="n">Pupils</th><th scope="col" class="n">Unfilled</th><th scope="col" class="n">Places offered ' + oy + '</th><th scope="col" class="n">Named it first ' + oy + '</th></tr></thead><tbody>' +
      list.map((s, i) => `<tr${!allRows && i >= 10 ? ' class="pl-fold"' : ''}><th scope="row"><a href="${href(s[0])}">${esc(s[1])}</a></th><td class="n">${fmt(s[6])}</td><td class="n">${fmt(s[7])}</td><td class="n">${spare(s)}</td><td class="n">${fmt(s[8])}</td><td class="n">${s[9] == null ? '–' : fmt(s[9])}</td></tr>`).join('') + '</tbody>';
    more.hidden = allRows || list.length <= 10; more.textContent = 'Show all ' + list.length + ' schools';
    $('pa-sch-s').textContent = 'The ' + plural(list.length, PHASE[phOf()] + ' school') + (k === 'p' ? ' in this planning area' : ' here') + ', in alphabetical order. Places and pupils are for May ' + (cy + 1) + '; places offered and first preferences for entry in September ' + oy + '. A dash for first preferences: fewer than ' + C.small + ' places were offered, or the school did not admit that year. Schools are listed, not ranked.';
  }
  function paTable() {
    const tb = $('pa-pas');
    if (k !== 'a') { show('pa-pas-c', false); return; }
    const list = Object.entries(L.pa).filter(([, v]) => v.ph === ph).sort((a, b) => a[1].n.localeCompare(b[1].n));
    if (!list.length) { show('pa-pas-c', false); return; }
    show('pa-pas-c', true);
    const cy = C.years.cap, oy = C.years.off;
    tb.innerHTML = '<thead><tr><th scope="col">Planning area</th><th scope="col" class="n">Schools</th><th scope="col" class="n">Places</th><th scope="col" class="n">Unfilled (%)</th><th scope="col" class="n">First preferences offered ' + oy + ' (%)</th><th scope="col" class="n">Forecast change in ' + ENT[ph] + ' (%)</th></tr></thead><tbody>' +
      list.map(([c, v]) => { const r = at(v.cap, cy), f = fcChange(v.fc); return `<tr><th scope="row"><a href="${ahref('p', c)}">${esc(v.n)}</a></th><td class="n">${fmt(v.s)}</td><td class="n">${fmt(r && r[1])}</td><td class="n">${r ? unf(r) : '–'}</td><td class="n">${fpo(at(v.off, oy)) ?? '–'}</td><td class="n">${f ? (f.ch > 0 ? '+' : '') + f.ch : '–'}</td></tr>`; }).join('') + '</tbody>';
    const f0 = list.map(([, v]) => fcChange(v.fc)).find(Boolean);
    $('pa-pas-s').textContent = name + ' plans its ' + PHASE[ph] + ' places in ' + plural(list.length, 'planning area') + ', listed alphabetically. Places and unfilled places are for May ' + (cy + 1) + ' at the schools in each today; the forecast change runs from ' + (f0 ? ay(f0.a[0]) + ' to ' + ay(f0.b[0]) : 'the latest count to the last year forecast') + ', as ' + name + ' forecasts it.';
  }

  /* ---------- England and regions: every local authority ---------- */
  let HEX = null;
  function hexMap() {
    const el = $('pa-hex');
    if (k !== 'e' && k !== 'r') { show('pa-hex-c', false); X.put('pa-hex', null); return; }
    if (!HEX) { d3.json('/places/data/hex.json').then((j) => { HEX = j; hexMap(); }).catch(() => show('pa-hex-c', false)); return; }
    show('pa-hex-c', true);
    const cy = C.years.cap, ALL = Object.entries(HEX.hexes).map(([c, h]) => ({c, q: h.q, r: h.r, la: C.la[c], v: C.la[c] && C.la[c][ph] ? unf(at(C.la[c][ph].cap, cy)) : null}));
    const W = Math.min(480, width(el)), qs = d3.extent(ALL, (d) => d.q + (d.r & 1) / 2), rs = d3.extent(ALL, (d) => d.r);
    const size = (W - 4) / ((qs[1] - qs[0] + 1) * Math.sqrt(3)), H = Math.ceil((rs[1] - rs[0]) * 1.5 * size + 2 * size + 4);
    const px = (d) => (d.q + (d.r & 1) / 2 - qs[0] + 0.5) * Math.sqrt(3) * size + 2, py = (d) => (rs[1] - d.r) * 1.5 * size + size + 2;
    const dp = 'M' + d3.range(6).map((i) => { const t = Math.PI / 180 * (60 * i - 30); return (Math.cos(t) * (size - 0.6)).toFixed(2) + ',' + (Math.sin(t) * (size - 0.6)).toFixed(2); }).join('L') + 'Z';
    const vals = ALL.map((d) => d.v).filter((v) => v != null), lo = d3.min(vals), hi = d3.max(vals), col = d3.scaleLinear([lo, hi], ['#EEF1F5', '#2E3A4E']).clamp(true);
    const inReg = (d) => k === 'e' || (d.la && d.la.r === id);
    const s = svg(el, W, H, 'Map of local authorities shaded by the share of ' + PHASE[ph] + ' places unfilled'); s.style('max-width', '480px').style('margin', '0 auto');
    s.append('g').selectAll('path').data(ALL).join('path').attr('d', dp).attr('transform', (d) => `translate(${px(d)},${py(d)})`)
      .attr('fill', (d) => (!inReg(d) ? '#fff' : d.v == null ? '#F6F7F9' : col(d.v))).attr('stroke', (d) => (inReg(d) ? '#fff' : '#E3E7ED')).style('cursor', 'pointer')
      .on('pointerenter pointermove', (ev, d) => showTip(ev, '<b>' + esc(d.la ? d.la.n : d.c) + '</b><br>' + (d.v == null ? 'No figure' : d.v + '% of places unfilled')))
      .on('pointerleave', hideTip).on('click', (ev, d) => { location.href = ahref('a', d.c, ph); });
    key(el, [`<i style="background:${col(lo)}"></i>${lo}% unfilled`, `<i style="background:${col((lo + hi) / 2)}"></i>${Math.round((lo + hi) / 2)}%`, `<i style="background:${col(hi)}"></i>${hi}%`].concat(k === 'r' ? ['White: outside ' + esc(name)] : []));
    $('pa-hex-s').textContent = 'One hexagon for each local authority, placed roughly where it lies and shaded by the share of its ' + PHASE[ph] + ' places unfilled in May ' + (cy + 1) + ': darker for more. Tap a hexagon to open the local authority.';
    X.put('pa-hex', () => ({cols: [{t: 'Local authority'}, {t: 'Unfilled places (%)', d: 0}], rows: ALL.filter(inReg).filter((d) => d.la).sort((a, b) => a.la.n.localeCompare(b.la.n)).map((d) => ({cells: [d.la.n, d.v]}))}));
  }
  function areaTable() {
    const tb = $('pa-las');
    if (k !== 'e' && k !== 'r') { show('pa-las-c', false); return; }
    show('pa-las-c', true);
    const cy = C.years.cap, oy = C.years.off;
    const list = k === 'e' ? Object.entries(C.reg).map(([c, v]) => ['r', c, v]) : C.reg[id].las.map((c) => ['a', c, C.la[c]]);
    const rows = list.filter((x) => x[2] && x[2][ph]).sort((a, b) => a[2].n.localeCompare(b[2].n));
    $('pa-las-h').textContent = k === 'e' ? 'The regions' : 'Its local authorities';
    tb.innerHTML = areaRows(rows, k === 'e' ? 'Region' : 'Local authority', false);
    $('pa-las-s').textContent = (k === 'e' ? 'England’s nine regions' : name + '’s ' + rows.length + ' local authorities') + ', listed alphabetically, for ' + PHASE[ph] + ' schools. Places are for May ' + (cy + 1) + '; first preferences for entry in September ' + oy + '; the forecast change is from the latest count to the last year forecast.';
    // England: every local authority too, folded to ten rows
    show('pa-all-c', k === 'e');
    if (k === 'e') { const all = Object.entries(C.la).filter(([, v]) => v[ph]).map(([c, v]) => ['a', c, v]).sort((a, b) => a[2].n.localeCompare(b[2].n));
      $('pa-all').innerHTML = areaRows(all, 'Local authority', !allLa); const mo = $('pa-all-more'); mo.hidden = allLa; mo.textContent = 'Show all ' + all.length + ' local authorities';
      $('pa-all-s').textContent = 'All ' + all.length + ' local authorities, listed alphabetically, with the same figures for ' + PHASE[ph] + ' schools.'; }
  }
  let allLa = false;
  $('pa-all-more').addEventListener('click', () => { allLa = true; areaTable(); });
  function areaRows(rows, label, fold) {
    const cy = C.years.cap, oy = C.years.off;
    return '<thead><tr><th scope="col">' + label + '</th><th scope="col" class="n">Schools</th><th scope="col" class="n">Places</th><th scope="col" class="n">Unfilled (%)</th><th scope="col" class="n">A quarter or more empty</th><th scope="col" class="n">First preferences offered ' + oy + ' (%)</th><th scope="col" class="n">Forecast change in ' + ENT[ph] + ' (%)</th></tr></thead><tbody>' +
      rows.map(([kk, c, v], i) => { const r = at(v[ph].cap, cy), f = fcChange(v[ph].fc); return `<tr${fold && i >= 10 ? ' class="pl-fold"' : ''}><th scope="row"><a href="${ahref(kk, c, ph)}">${esc(v.n)}</a></th><td class="n">${fmt(r && r[5])}</td><td class="n">${fmt(r && r[1])}</td><td class="n">${r ? unf(r) : '–'}</td><td class="n">${fmt(r && r[6])}</td><td class="n">${fpo(at(v[ph].off, oy)) ?? '–'}</td><td class="n">${f ? (f.ch > 0 ? '+' : '') + f.ch : '–'}</td></tr>`; }).join('') + '</tbody>';
  }

  /* ---------- the page ---------- */
  function draw() { if (!G) return; apps(); places(); forecast(); schoolMap(); hexMap(); }
  let t = null; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 150); }); addEventListener('ax-redraw', draw);
  $('pa-sch-more').addEventListener('click', () => { allRows = true; schoolTable(); });

  function stamp() {
    const u = new URL(location.href);
    if (k !== 'e') { u.searchParams.set('k', k); u.searchParams.set('id', id); }
    if (k === 'p' || ph === 'P') u.searchParams.delete('ph'); else u.searchParams.set('ph', ph);
    history.replaceState(history.state, '', u.pathname + u.search + u.hash); if (window.AXtabs) AXtabs.stamp();
  }
  function render() {
    G = k === 'e' ? C.eng[ph] : k === 'r' ? C.reg[id][ph] : k === 'a' ? C.la[id][ph] : k === 'p' ? PA : P[ph];
    $('pa-ph').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.p === phOf())));
    $('pa-ph-f').hidden = k === 'p';
    if (!G || (!G.cap.length && !G.off.length)) {
      $('pa-body').hidden = true; const m = $('pa-missing'); m.hidden = false; m.textContent = name + ' has no ' + PHASE[ph] + ' schools in these files. Choose the other phase above.'; if (window.AXready) AXready(); return;
    }
    $('pa-missing').hidden = true; $('pa-body').hidden = false;
    allRows = false; mount(); summary(); schoolTable(); paTable(); areaTable(); draw(); stamp();
    if (window.AXready) AXready();
  }
  function header() {
    const h1 = $('pa-name'); h1.textContent = name; document.title = name + ': places · Places Explorer · mrkdltn.com';
    $('pa-kind').textContent = KIND[k];
    const n = (o) => (o ? (lastOf(o.cap) || [])[5] : 0);
    const meta = k === 'p' ? [KIND.p + ' for ' + PHASE[PA.ph] + ' schools', L.n, plural(PA.s, PHASE[PA.ph] + ' school')]
      : [KIND[k], k === 'a' && C.la[id].r && C.reg[C.la[id].r] ? C.reg[C.la[id].r].n : '', [n(G0('P')) && plural(n(G0('P')), 'primary school', 'primary schools'), n(G0('S')) && plural(n(G0('S')), 'secondary school', 'secondary schools')].filter(Boolean).join(' and ')];
    $('pa-meta').textContent = meta.filter(Boolean).join(' · ');
    h1.dataset.carryPlace = KIND[k];
    $('pa-hint').hidden = !random; $('pa-another').hidden = k === 'e';
    $('pa-kinds').querySelectorAll('a').forEach((a) => { if (a.dataset.k === k) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.querySelectorAll('.ax-nav a').forEach((a) => { if (a.dataset.v === (k === 'e' ? 'england' : 'areas')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('pa-src-c').textContent = C.release.capacity.release + ', published ' + date(C.release.capacity.published);
    $('pa-src-o').textContent = C.release.offers.release + ', published ' + date(C.release.offers.published);
  }
  const G0 = (p) => (k === 'e' ? C.eng[p] : k === 'r' ? C.reg[id][p] : k === 'a' ? C.la[id][p] : k === 'c' ? P[p] : null);

  let GR = null;
  const groups = () => GR || (GR = d3.json('/places/data/groups.json').then((j) => j.data));
  function pick(kind) {          // an area of the kind at random, for a first visit or "Show me another"
    if (kind === 'r') { const c = Object.keys(C.reg); return Promise.resolve(c[Math.floor(Math.random() * c.length)]); }
    if (kind === 'a') { const c = Object.keys(C.la).filter((x) => C.la[x].P || C.la[x].S); return Promise.resolve(c[Math.floor(Math.random() * c.length)]); }
    return groups().then((g) => { const c = g.id.filter((x, i) => g.k[i] === kind && g.n[i] >= 3); return c[Math.floor(Math.random() * c.length)]; });
  }
  function load() {
    const fail = (msg) => { $('pa-body').hidden = true; const m = $('pa-missing'); m.hidden = false; m.textContent = msg; if (window.AXready) AXready(); };
    if (k === 'e') { name = 'England'; header(); render(); return Promise.resolve(); }
    if (k === 'r') { if (!C.reg[id]) return fail('No region has the code ' + id + '.'); name = C.reg[id].n; header(); render(); return Promise.resolve(); }
    if (k === 'a') {
      if (!C.la[id]) return fail('No local authority has the code ' + id + '.');
      return d3.json('/places/data/la/' + id + '.json').then((j) => { L = j; L.code = id; name = C.la[id].n; header(); render(); }).catch(() => fail('The figures for this local authority could not be loaded.'));
    }
    if (k === 'p') return d3.json('/places/data/pa.json').then((m) => { const la = m[id]; if (!la) return fail('No planning area has the code ' + id + '.');
      return d3.json('/places/data/la/' + la + '.json').then((j) => { L = j; L.code = la; PA = L.pa[id]; name = PA.n; header(); render(); }); }).catch(() => fail('The figures for this planning area could not be loaded.'));
    if (k === 'c') return d3.json('/places/data/pcon/' + id + '.json').then((j) => { P = j; name = P.n; header(); render(); }).catch(() => fail('No constituency has the code ' + id + ', or its figures could not be loaded.'));
  }
  $('pa-ph').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || k === 'p' || b.dataset.p === ph) return; ph = b.dataset.p; header(); render(); });

  d3.json('/places/data/core.json').then((core) => {
    C = core;
    const start = id || k === 'e' ? Promise.resolve() : pick(k).then((c) => { id = c; random = true; });
    start.then(load);
    AXsearch($('pa-q'), $('pa-list'), (r) => { location.href = r.kind ? ahref(r.kind, r.id) : href(r.urn); }, true);
    $('pa-another').addEventListener('click', () => pick(k).then((c) => { id = c; random = true; L = P = PA = null; allRows = false; load(); }));
  }).catch((e) => { console.error(e); const m = $('pa-missing'); m.hidden = false; m.textContent = 'The figures could not be loaded. Please try again.'; if (window.AXready) AXready(); });
})();
