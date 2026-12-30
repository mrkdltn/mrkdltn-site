/* Attendance Explorer: one school, from the DfE's termly and full-year absence statistics.
   Data: core.json (England by phase and period), bench/<la>.json (the same for the school's local authority), sch/<urn % shards>.json (one school's history),
   dist_<phase>.json (every school of the phase, newest period). Rates are hundredths of a percentage point.
   A school's values per period: [enrolments, overall, unauthorised, persistent absence, illness, unauthorised holiday];
   benchmarks: [overall, unauthorised, persistent absence]. Nothing animates. */
(function () {
  const location = (window.ONE_AT || window).location, history = (window.ONE_AT || window).history;   // inside /one/ a tool has an address of its own (site/one/host.js)
  const INK = '#0B1A2E', MUTED = '#55627A', VERD = '#2F6F66', GRID = '#EEF1F5', SOFT = '#C9D0DB';
  // added schools are slate lines told apart by dash and a number, never by extra hues
  const OTHERS = ['#33405A', '#55627A', '#33405A', '#55627A'], ODASH = ['7 3', '2 3', '10 3 2 3', '1 4'];
  const GRADES = [['Exceptional', '#0176E0', '#fff'], ['Strong standard', '#33903C', '#fff'], ['Expected standard', '#5CD168', '#0B1A2E'], ['Needs attention', '#FF8341', '#0B1A2E'], ['Urgent improvement', '#CE1E02', '#fff']];
  const PH = {P: 'primary schools', S: 'secondary schools', X: 'special schools'};
  const MEAS = {abs: {i: 1, b: 0, n: 'overall absence', step: 25}, pa: {i: 3, b: 2, n: 'persistent absence', step: 100}};
  const $ = (id) => document.getElementById(id);
  const pc = (v, dp) => (v == null ? '–' : (dp == null ? Math.round(v / 10) / 10 : v / 100).toFixed(dp == null ? 1 : dp) + '%');      // shown figures round hundredths to tenths, the same way differences do
  // a difference between two rates is the difference of the figures as shown (tenths), in hundredths
  // a difference is the true difference, rounded once: taken from the stored hundredths, not from the two rounded figures
  const gap = ((a, b) => { const d = a - b; return Math.sign(d) * Math.round(Math.abs(d) / 10); });
  const rd = (a, b) => gap(a, b) * 10;
  const pts = (t) => (Math.abs(t) / 10).toFixed(1);
  const ay = (p) => { const y = +p.slice(0, 4); return y + '/' + String((y + 1) % 100).padStart(2, '0'); };
  const period = (p) => (p.endsWith('AS') ? 'autumn and spring terms ' + ay(p) : ay(p));
  const month = (ym) => new Date(ym + '-15T12:00:00').toLocaleDateString('en-GB', {month: 'long', year: 'numeric'});
  const date = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
  const width = (el) => Math.max(280, Math.floor(el.getBoundingClientRect().width));
  const svg = (el, w, h, label) => { el.innerHTML = ''; return d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', label); };
  const key = (el, items) => { const k = document.createElement('div'); k.className = 'ax-key'; items.forEach((t) => { const s = document.createElement('span'); s.innerHTML = t; k.appendChild(s); }); el.appendChild(k); };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

  const tip = $('ax-tip');
  const showTip = (ev, html) => { tip.innerHTML = html; tip.hidden = false; const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(ev.clientX + 12, innerWidth - r.width - 8)) + 'px';
    tip.style.top = (ev.clientY + 16 + r.height > innerHeight ? Math.max(8, ev.clientY - r.height - 12) : ev.clientY + 16) + 'px'; };
  const hideTip = () => { tip.hidden = true; };
  const tipOn = (sel, html) => sel.on('pointerenter pointermove', (ev, d) => showTip(ev, html(d))).on('pointerleave', hideTip).on('click', (ev, d) => { ev.stopPropagation(); showTip(ev, html(d)); });
  document.addEventListener('click', hideTip); addEventListener('scroll', hideTip, {passive: true});

  let B, S, urn, meas = new URLSearchParams(location.search).get('m') === 'pa' ? 'pa' : 'abs', vs = [], dist = null, random = false;
  const shards = new Map(), dists = new Map();
  const school = (u) => { const k = (+u) % B.shards; if (!shards.has(k)) shards.set(k, d3.json('/attendance/data/sch/' + k + '.json')); return shards.get(k).then((j) => j[u] || null); };
  // the school's local authority, for comparison: its figures join England's in B
  const las = new Map(), withLa = (s) => { if (!las.has(s.la)) { const f = d3.json('/attendance/data/bench/' + s.la + '.json').then((j) => { B.bench[s.la] = j.bench; if (j.kinds) B.kinds[s.la] = j.kinds; }); f.catch(() => las.delete(s.la)); las.set(s.la, f); } return las.get(s.la).then(() => s); };
  const getDist = (ph) => { if (!dists.has(ph)) dists.set(ph, d3.json('/attendance/data/dist_' + ph + '.json')); return dists.get(ph); };
  const bench = (area, ph, p) => (B.bench[area] && B.bench[area][ph] && B.bench[area][ph][p]) || null;

  // A section's heading says what the section shows; the label it had becomes a small line above it.
  const finding = (h2, label, text) => { if (!h2) return; let k = h2.previousElementSibling; if (!k || !k.classList.contains('ax-kick')) { k = document.createElement('p'); k.className = 'ax-kick'; h2.before(k); }
    k.hidden = !text; k.textContent = label; h2.textContent = text || label; };
  const cap = (t) => t.replace(/^./, (c) => c.toUpperCase()), joinAnd = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  /* ---------- the bar under every chart: Chart / Table, Download and the source (/assets/chartbar.js, 12 December 2026) ----------
     Each chart hands put() the figures it has just drawn; the table and the CSV are made from those, so they cannot drift apart. */
  const {r1, g1, pct: PCT, pts: PTS, cnt: CNT} = AXtools.T, X = AXtools.bars({file: () => (S ? S.n : ''), say: 'A reading of the data, not a judgement on the school.'}), put = X.put;
  const dfe = (r, more) => 'Department for Education, Pupil absence in schools in England, ' + B.release[r].release + ' (published ' + date(B.release[r].published) + ')' + (more || '') + '.';
  const SRC = {
    'sx-among': () => dfe('autumn_spring', S && S.ofs ? '; similar schools as on the Ofsted Explorer' : ''), 'sx-simt': () => SRC['sx-among'](),
    'sx-map': () => dfe('autumn_spring', '; locations from Get Information about Schools, read on 29 November 2026'), 'sx-near': () => SRC['sx-map'](),
    'sx-res': () => dfe('autumn_spring', '; Key stage 4 performance 2025/26, provisional (28 October 2026)'),
    'sx-hist': () => dfe('full_year'), 'sx-rank': () => SRC['sx-hist'](), 'sx-chg': () => SRC['sx-hist'](),
    'sx-moved': () => dfe('full_year', '; overall absence now from ' + B.release.autumn_spring.release + ' (published ' + date(B.release.autumn_spring.published) + ')'),
    'sx-cmp': () => dfe('autumn_spring', '; change since ' + ay(B.base) + ' from ' + B.release.full_year.release + ' (published ' + date(B.release.full_year.published) + ')') };
  function mountBars() {
    const add = (id, name, from) => X.add(id, name, Object.assign({source: SRC[id] || (() => dfe('autumn_spring'))}, from));
    add('sx-read', 'absence-three-ways'); add('sx-kind', 'kinds-of-absence'); add('sx-among', 'absence-similar-schools'); add('sx-map', 'map-similar-schools'); add('sx-res', 'absence-and-attainment-8');
    add('sx-dist', 'absence-distribution'); add('sx-hist', 'absence-by-year'); add('sx-rank', 'place-among-similar-schools'); add('sx-chg', 'absence-change');
    add('sx-simt', 'similar-schools-table', {from: 'sx-simt', after: 'sx-simt-more', before: () => { if (!simAll) { simAll = true; simTable(); } }});
    add('sx-moved', 'similar-schools-moved', {from: 'sx-moved'}); add('sx-cmp', 'side-by-side', {from: 'sx-cmp'}); add('sx-near', 'schools-nearby', {from: 'sx-near'});
  }
  // a histogram as a table: the same bins, with the tails gathered in the first and last as the chart gathers them
  const binTable = (v, mine, what, all, fmt) => ({cols: [{t: what}, CNT(all), CNT('Others in its local authority')], rows: v.bins.map((b, i) => ({me: b.me, cells: [(i === 0 ? 'Below ' + fmt(b.x1) : i === v.bins.length - 1 ? fmt(b.x0) + ' or more' : fmt(b.x0) + ' to ' + fmt(b.x1)) + (b.me ? ' (this school)' : ''), b.n, b.la]})),
    note: 'Each row runs from its first figure up to, but not including, its second, on the figures before they are rounded.' + (mine == null ? '' : ' The shaded row holds this school.')});

  const stamp = () => {};          /* the tabs are gone (26 Dec); kept so earlier calls still work */

  function head() {
    if (window.AXready) AXready();
    const L = B.latest, prevP = B.periods.filter((p) => p.endsWith('AS') && p < L).pop(), now = S.h[L], was = prevP && S.h[prevP];
    const la = B.la_names[S.la] || '', e = bench('E', S.ph, L), l = bench(S.la, S.ph, L);
    $('sx-name').textContent = S.n;
    $('sx-name').dataset.carryPlace = [cap(PH[S.ph].replace(/ schools?$/, '')), la].filter(Boolean).join(' · ');
    $('sx-name').dataset.carryFig = now && now[1] != null ? 'Absence ' + pc(now[1]) + (e ? ' · England ' + pc(e[0]) : '') : '';
    if (window.AXtools) AXtools.setPlace({kind: 'school', id: urn, name: S.n, href: AXsearch.href(urn)});
    $('sx-hint').hidden = !random;
    const link = (t, k, id) => (id ? `<a href="${AXsearch.ghref(k, id)}">${esc(t)}</a>` : esc(t));
    $('sx-meta').innerHTML = [esc(PH[S.ph].replace(/s$/, '').replace(/^./, (c) => c.toUpperCase())), esc(S.town), esc(la), S.trust ? esc(S.tname || S.trust) + (S.tj ? esc(', joined ' + month(S.tj) + (S.tprev ? ' from ' + S.tprev : '')) : '') : '', S.pcon ? link(S.pcon + ' constituency', 'c', S.pc_code) : ''].filter(Boolean).join(' · ');
    if (!window.AXembed) document.title = S.n + ': attendance · Attendance Explorer · mrkdltn.com';
    { const cmp = [['England', e && e[0]], [la || 'its local authority', l && l[3] >= 3 ? l[0] : null], ['similar schools', S.sim ? S.sim[0] : null]].filter((c) => c[1] != null), groups = [];
      if (now && now[1] != null) cmp.forEach((c) => { const t = gap(now[1], c[1]), w = Math.abs(t) < 3 ? 'close to' : t > 0 ? 'higher than' : 'lower than',          /* 'close to' is a gap shown as 0.2 points or less, so the word never sits beside a figure of 0.3 */ g = groups.find((x) => x.w === w); if (g) g.names.push(c[0]); else groups.push({w, names: [c[0]]}); });
      const parts = groups.map((g) => g.w + ' ' + joinAnd(g.names));
      finding($('sx-period'), 'Absence in the ' + period(L), parts.length ? 'Overall absence is ' + (parts.length < 2 ? parts[0] : parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1]) : null); }
    { const pn = $('sx-phase-n'); if (pn) pn.textContent = PH[S.ph]; } $('sx-base-n').textContent = ay(B.base) + ' and ' + ay(B.fy_last);
    $('sx-src').textContent = `“${B.release.autumn_spring.title}” (${B.release.autumn_spring.release}, published ${date(B.release.autumn_spring.published)}) and “${B.release.full_year.title}” (${B.release.full_year.release}, published ${date(B.release.full_year.published)})`;
    const R = $('sx-reading'), K = $('sx-kpis');
    if (!now) { R.textContent = `No rate is shown for this school for the ${period(L)}. It had fewer than ${B.min_enrol} pupils on roll, or no figures were published.`; K.innerHTML = ''; }
    else {
      let t = `Pupils at ${esc(S.n)} missed <b>${pc(now[1])}</b> of their sessions in the ${period(L)}`;
      if (was) { const d = gap(now[1], was[1]); t += d === 0 ? `, unchanged from the same two terms a year earlier` : `, <b>${pts(d)}</b> points ${d < 0 ? 'lower' : 'higher'} than in the same two terms a year earlier (${pc(was[1])})`; }
      t += '.';
      if (e) { const d = gap(now[1], e[0]); t += ` Across England’s ${PH[S.ph]} the figure was ${pc(e[0])}` + (d === 0 ? ', the same.' : `, so absence here was ${pts(d)} points ${d < 0 ? 'lower' : 'higher'}.`); }
      R.innerHTML = t + '<span class="ax-pills">' + (was ? AXc.pill(gap(now[1], was[1]), 'a year earlier', true) : '') + (e ? AXc.pill(gap(now[1], e[0]), 'England', true) : '') + (l ? AXc.pill(gap(now[1], l[0]), la, true) : '') + '</span>';
      const k = [['Overall absence', pc(now[1]), was ? 'a year earlier ' + pc(was[1]) : ''], ['Persistent absence', pc(now[3]), was ? 'a year earlier ' + pc(was[3]) : ''],
        ['Unauthorised absence', pc(now[2]), e ? 'England ' + pc(e[1]) : ''], [la + ' ' + PH[S.ph], l ? pc(l[0]) : '–', l ? 'persistent ' + pc(l[2]) : ''], ['England ' + PH[S.ph], e ? pc(e[0]) : '–', e ? 'persistent ' + pc(e[2]) : '']];
      K.innerHTML = k.map((x) => `<div class="ax-kpi"><div class="k">${esc(x[0])}</div><div class="v">${x[1]}</div><div class="d">${x[2] || '&nbsp;'}</div></div>`).join('');
    }
    { const w = $('sx-whole'); if (w) { w.hidden = !S.oe; w.href = whole(urn).replace('?view=attendance', '').replace('/attendance/school/', '/explorer/school/'); } const pk = $('oe-pack'); if (pk && !embed) pk.href = '/explorer/pack/?school=' + urn; }
    const O = $('sx-ofsted');
    if (S.g) { const g = GRADES[S.g[0]]; O.innerHTML = `Ofsted graded attendance and behaviour <span class="ax-grade"><i style="background:${g[1]}"></i>${g[0]}</span>` + (S.g[1] ? ` at the inspection of ${date(S.g[1])}.` : '.') + ` <a href="/explorer/school/${urn}/">See the full report card in the Ofsted Explorer</a>.`; O.hidden = false; }
    else { O.hidden = true; O.innerHTML = ''; }
  }

  let names = null, namesP = null, simSort = 'abs', simAll = false;
  // the school beside England, its local authority and the 20 schools most like it. No expected rate is given.
  function readings() {
    const card = $('sx-read-c'), el = $('sx-read'), M = MEAS[meas], L = B.latest, now = S.h[L]; card.hidden = !(now && S.sim); if (card.hidden) return;
    const mine = now[M.i], e = bench('E', S.ph, L), l = bench(S.la, S.ph, L);
    { const d = mine == null || S.sim[M.b] == null ? null : gap(mine, S.sim[M.b]); finding(card.querySelector('h2'), 'Read three ways', d == null ? null : d === 0 ? `${cap(M.n)} is the same as across its ${S.nn.length} similar schools` : `${cap(M.n)} is ${pts(d)} points ${d > 0 ? 'higher' : 'lower'} than across its ${S.nn.length} similar schools`); }
    const rows = [['England ' + PH[S.ph], e && e[M.b]], [(B.la_names[S.la] || 'Local authority') + ' ' + PH[S.ph], l && l[M.b]], [`The ${S.nn.length} similar schools`, S.sim[M.b], true]].filter((r) => r[1] != null);
    const W = width(el), narrow = W < 560, rh = narrow ? 62 : 46, lab = narrow ? 0 : 250, m = {l: lab + 8, r: narrow ? 12 : 200, t: 8, b: 26}, H = m.t + rows.length * rh + m.b, s = svg(el, W, H, 'The school beside three comparisons');
    const all = rows.map((r) => r[1]).concat([mine]), pad = (d3.max(all) - d3.min(all)) * 0.15 + 30;
    const x = d3.scaleLinear([Math.max(0, d3.min(all) - pad), d3.max(all) + pad], [m.l, W - m.r]);
    x.ticks(narrow ? 4 : 6).forEach((t) => { s.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', GRID); s.append('text').attr('x', x(t)).attr('y', H - 8).attr('text-anchor', 'middle').text((t / 100) + '%'); });
    rows.forEach((r, i) => { const y = m.t + i * rh + (narrow ? 40 : rh / 2), g = gap(mine, r[1]), col = AXc.gap(g);
      s.append('text').attr('x', narrow ? m.l : lab).attr('y', narrow ? y - 22 : y + 4).attr('text-anchor', narrow ? 'start' : 'end').attr('class', 'strong').text(r[0] + (narrow ? ': ' + pc(r[1]) : ''));
      s.append('line').attr('x1', x(r[1])).attr('x2', x(mine)).attr('y1', y).attr('y2', y).attr('stroke', col).attr('stroke-width', 3);
      s.append('line').attr('x1', x(r[1])).attr('x2', x(r[1])).attr('y1', y - 11).attr('y2', y + 11).attr('stroke', MUTED).attr('stroke-width', 3);      // comparisons are slate; green and rust mean direction only (Mark, 24 November)
      s.append('path').attr('d', d3.symbol(d3.symbolDiamond, 110)()).attr('transform', `translate(${x(mine)},${y})`).attr('fill', INK);
      s.append('text').attr('x', narrow ? W - m.r : W - m.r + 10).attr('y', narrow ? y - 22 : y + 4).attr('text-anchor', narrow ? 'end' : 'start').style('fill', col).text(narrow ? (g === 0 ? 'same' : (g < 0 ? '−' : '+') + pts(g)) : pc(r[1]) + ' · ' + (g === 0 ? 'the same' : 'school ' + pts(g) + ' ' + (g < 0 ? 'lower' : 'higher')));
      s.append('rect').attr('x', Math.min(x(r[1]), x(mine)) - 12).attr('width', Math.abs(x(r[1]) - x(mine)) + 24).attr('y', y - 15).attr('height', 30).attr('fill', 'transparent').attr('data-tell', `${r[0]} | ${cap(M.n)} ${pc(r[1])}. This school: ${pc(mine)}, ${g === 0 ? 'the same' : pts(g) + ' points ' + (g < 0 ? 'lower' : 'higher')}`); });
    key(el, [`<i style="background:${INK};transform:rotate(45deg);width:10px"></i>${esc(S.n)}, ${pc(mine)}`, `<i style="background:${MUTED};width:3px;height:14px"></i>The comparison`, `<i style="background:${AXc.VERD}"></i>Lower absence here`, `<i style="background:${AXc.RUST}"></i>Higher absence here`]);
    const gs = gap(mine, S.sim[M.b]);
    put('sx-read', () => ({cols: [{t: 'School or comparison'}, PCT(cap(M.n)), PTS('This school, compared with it')], rows: [{me: true, cells: [S.n, r1(mine), null]}].concat(rows.map((r) => ({cells: [r[0], r1(r[1]), g1(mine, r[1])]})))}));
    $('sx-read-r').innerHTML = `Across the ${S.nn.length} schools most like it, ${M.n} was <b>${pc(S.sim[M.b])}</b>. The school’s ${pc(mine)} was ` + (gs === 0 ? 'the same.' : `<b>${pts(gs)}</b> points ${gs < 0 ? 'lower' : 'higher'}.`) + (meas === 'pa' ? (() => { const r = paReading(); return r ? ' ' + r.text : ''; })() : '');
    { const sv = [[`England’s ${PH[S.ph]}`, e && e[4]], [`${B.la_names[S.la] || 'its local authority'}’s`, l && l[4]], [`its ${S.nn.length} similar schools`, S.simsev]].filter((r) => r[1] != null), el2 = $('sx-sev'); el2.hidden = !sv.length;
      el2.innerHTML = sv.length ? `<b>Severe absence</b>, the share of pupils who missed half or more of their sessions, is never shown for a single school. Across ${joinAnd(sv.map((r, k) => (k ? 'across ' : '') + `${r[0]}${k ? '' : ' it was'} <b>${pc(r[1])}</b>`))}.` : ''; }
    const c = S.ctx; $('sx-ctx').textContent = c ? `Its circumstances in the January 2026 census: ${c[4].toLocaleString('en-GB')} pupils; ${c[0].toFixed(1)}% eligible for free school meals; ${c[2].toFixed(1)}% with SEN support; ${c[3].toFixed(1)}% with an education, health and care plan; ${c[1].toFixed(1)}% with a first language other than English; ${c[5] ? 'rural' : 'urban'}.` : '';
        $('sx-sim-o').innerHTML = S.ofs ? (S.oe ? `These are the school’s similar schools on the <a href="/explorer/school/${urn}/">Ofsted Explorer</a>, where the same schools are the comparison for its results.` : 'These are the 50 similar schools the Ofsted Explorer’s model gives this school, matched on its pupils’ earlier attainment and circumstances. The school has no page there yet, because it has no report card.') + (S.ofsx ? ` ${S.ofsx === 1 ? 'One of them is a middle or all-through school' : S.ofsx + ' of them are middle or all-through schools'}, whose absence takes in older pupils, so ${S.ofsx === 1 ? 'it is' : 'they are'} left out here and the page compares it with ${S.nn.length}.` : '') : S.ph === 'X' ? '' : 'The Ofsted Explorer has no similar schools for this school, so these are matched here on its circumstances.';
  }

  // histogram of a distribution with this school marked and its local authority's schools as ticks beneath
  function strip(el, values, mine, ticks, step, label, fmtTick, zero) {
    const W = width(el), H = Math.round(Math.min(300, Math.max(200, W * 0.34))), m = {t: 26, r: 14, b: 44, l: 14};
    const v = values.filter((x) => x != null).sort(d3.ascending), lo = Math.floor(d3.quantile(v, 0.005) / step) * step, hi = Math.ceil(d3.quantile(v, 0.995) / step) * step;
    const clamp = (x) => Math.max(lo, Math.min(hi - 1e-6, x));
    const bins = d3.bin().domain([lo, hi]).thresholds(d3.range(lo, hi, step))(v.map(clamp));
    const within = (b) => (t) => t != null && clamp(t) >= b.x0 && clamp(t) < b.x1; v.bins = bins.map((b) => ({x0: b.x0, x1: b.x1, n: b.length, la: ticks.filter(within(b)).length, me: mine != null && within(b)(mine)}));
    const s = svg(el, W, H, label), x = d3.scaleLinear([lo, hi], [m.l, W - m.r]), y = d3.scaleLinear([0, d3.max(bins, (b) => b.length)], [H - m.b, m.t]);
    s.append('g').selectAll('rect').data(bins).join('rect').attr('x', (b) => x(b.x0) + 0.5).attr('width', (b) => Math.max(0, x(b.x1) - x(b.x0) - 1)).attr('y', (b) => y(b.length)).attr('height', (b) => y(0) - y(b.length)).attr('fill', SOFT);
    s.append('g').selectAll('rect').data(v.bins).join('rect').attr('x', (b) => x(b.x0)).attr('width', (b) => x(b.x1) - x(b.x0)).attr('y', m.t).attr('height', y(0) - m.t).attr('fill', 'transparent').attr('data-tell', (b, i) => { const f = (t) => (zero ? (t > 0 ? '+' : t < 0 ? '−' : '') + (Math.abs(t) / 100).toFixed(2) + ' points' : (t / 100).toFixed(step % 100 ? 2 : 0) + '%'); return `${i === 0 ? 'Below ' + f(b.x1) : i === v.bins.length - 1 ? f(b.x0) + ' or more' : f(b.x0) + ' to ' + f(b.x1)} | ${b.n.toLocaleString('en-GB')} school${b.n === 1 ? '' : 's'}${b.me ? ', with this one' : ''}`; });
    s.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', MUTED);
    x.ticks(W < 480 ? 5 : 9).forEach((t) => s.append('text').attr('x', x(t)).attr('y', H - 6).attr('text-anchor', 'middle').text(fmtTick(t)));
    if (zero) s.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.t).attr('y2', y(0)).attr('stroke', MUTED).attr('stroke-dasharray', '3 3');
    s.append('g').selectAll('line').data(ticks.filter((t) => t != null)).join('line').attr('x1', (t) => x(clamp(t))).attr('x2', (t) => x(clamp(t))).attr('y1', y(0) + 4).attr('y2', y(0) + 14).attr('stroke', MUTED).attr('stroke-width', 1.5).attr('stroke-opacity', 0.75);
    if (mine != null) { const cx = x(clamp(mine));
      s.append('line').attr('x1', cx).attr('x2', cx).attr('y1', m.t - 4).attr('y2', y(0)).attr('stroke', INK).attr('stroke-width', 1.5);
      s.append('path').attr('d', d3.symbol(d3.symbolDiamond, 130)()).attr('transform', `translate(${cx},${m.t - 8})`).attr('fill', INK);
      s.append('text').attr('class', 'strong').attr('x', cx + (cx > W * 0.7 ? -12 : 12)).attr('y', m.t - 4).attr('text-anchor', cx > W * 0.7 ? 'end' : 'start').text(fmtTick(mine, true)); }
    return v;
  }

  function position() {
    const el = $('sx-dist'), M = MEAS[meas], now = S.h[B.latest];
    document.querySelectorAll('.sx-meas button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === meas)));
    document.querySelectorAll('.sx-meas-n').forEach((n) => { n.textContent = M.n + ' in the ' + period(B.latest); });
    if (!dist) return;
    const laIx = dist.la[dist.urn.indexOf(+urn)], ticks = dist[meas].filter((v, i) => dist.la[i] === laIx && dist.urn[i] !== +urn);
    const mine = now ? now[M.i] : null;
    const v = strip(el, dist[meas], mine, laIx == null ? [] : ticks, M.step, 'Distribution of ' + M.n + ' across ' + PH[S.ph], (t, own) => (own ? pc(t) : (t / 100) + '%'));
    key(el, [`<i style="background:${SOFT}"></i>All ${PH[S.ph]} in England (${v.length.toLocaleString('en-GB')})`, `<i style="background:${MUTED};width:2px;height:12px"></i>Others in ${esc(B.la_names[S.la] || 'the local authority')} (${ticks.length})`, `<i style="background:${INK};transform:rotate(45deg);width:10px"></i>${esc(S.n)}`]);
    { const h = el.closest('section').querySelector('h2'), label = 'Where it sits among ' + PH[S.ph]; finding(h, label, mine == null ? null : `${Math.round(100 * (v.length - d3.bisectRight(v, mine)) / v.length)}% of ${PH[S.ph]} had higher ${M.n} than this school`); }
    put('sx-dist', () => binTable(v, mine, cap(M.n), cap(PH[S.ph]) + ' in England', (t) => (t / 100).toFixed(M.step % 100 ? 2 : 0) + '%'));
    if (mine == null) { $('sx-dist-r').textContent = ''; return; }
    const lower = d3.bisectLeft(v, mine), share = Math.round(100 * (v.length - d3.bisectRight(v, mine)) / v.length), below = Math.round(100 * lower / v.length);
    const med = d3.median(v);
    $('sx-dist-r').innerHTML = `${M.n.replace(/^./, (c) => c.toUpperCase())} here was <b>${pc(mine)}</b>. The middle school in England, with as many schools above it as below, had ${pc(med)}. <b>${share}%</b> of ${PH[S.ph]} had a higher rate than this school and <b>${below}%</b> a lower one.`;
  }

  // (named yearChart, not history: a function called history hides the browser's own and breaks every address change)
  function yearChart(others) {
    const el = $('sx-hist'), M = MEAS[meas], W = width(el), H = Math.round(Math.min(380, Math.max(240, W * 0.5))), m = {t: 14, r: 16, b: 30, l: 42};
    const yrs = d3.range(+B.fy[0], +B.fy_last + 1).map(String), s = svg(el, W, H, M.n + ' by school year');
    { const p1 = B.fy[B.fy.length - 1], p0 = B.fy[B.fy.length - 2], a = S.h[p1] && S.h[p1][M.i], b = S.h[p0] && S.h[p0][M.i], d = a == null || b == null ? null : gap(a, b);
      finding(el.closest('section').querySelector('h2'), 'Year by year', d == null ? null : d === 0 ? `${cap(M.n)} was the same over the full year ${ay(p1)} as the year before` : `${cap(M.n)} ${d < 0 ? 'fell' : 'rose'} by ${pts(d)} points between the full years ${ay(p0)} and ${ay(p1)}`); }
    const ser = (h, i) => yrs.map((p) => ({p, v: h[p] ? h[p][i] : null}));
    const lines = [{d: yrs.map((p) => ({p, v: (bench('E', S.ph, p) || [])[M.b]})), c: MUTED, w: 2, n: 'England ' + PH[S.ph]},
      {d: yrs.map((p) => ({p, v: (bench(S.la, S.ph, p) || [])[M.b]})), c: MUTED, w: 2, dash: '2 3', n: (B.la_names[S.la] || 'Local authority') + ' ' + PH[S.ph]}]
      .concat(others.map((o, i) => ({d: ser(o.s.h, M.i), c: OTHERS[i % 4], w: 2, n: o.s.n, dash: ODASH[i % 4], tag: i + 1})), [{d: ser(S.h, M.i), c: INK, w: 3, n: S.n, me: true}]);
    const vals = lines.flatMap((l) => l.d.map((p) => p.v)).filter((v) => v != null); if (!vals.length) { put('sx-hist', null); el.textContent = 'No full-year figures have been published for this school yet.'; $('sx-hist-r').textContent = ''; return; }
    const x = d3.scalePoint(yrs, [m.l + 8, W - m.r - 8]), y = d3.scaleLinear([others.length ? d3.min(vals) * 0.85 : 0, d3.max(vals) * 1.08], [H - m.b, m.t]).nice(5);      // with places added, the axis closes in so the lines separate
    y.ticks(5).forEach((t) => { s.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', GRID); s.append('text').attr('x', m.l - 6).attr('y', y(t) + 4).attr('text-anchor', 'end').text((t / 100) + '%'); });
    const gx = x('2019'); s.append('rect').attr('x', gx - x.step() * 0.38).attr('width', x.step() * 0.76).attr('y', m.t).attr('height', H - m.b - m.t).attr('fill', '#F4F5F8');
    s.append('text').attr('x', gx).attr('y', m.t + 12).attr('text-anchor', 'middle').text(W < 520 ? 'no figures' : 'not published');
    yrs.forEach((p, i) => { if (W >= 640 || i % 2 === 0) s.append('text').attr('x', x(p)).attr('y', H - 8).attr('text-anchor', 'middle').text(W < 640 ? "'" + ay(p).slice(2) : ay(p)); });
    const line = d3.line().defined((p) => p.v != null).x((p) => x(p.p)).y((p) => y(p.v));
    lines.forEach((l) => { if (l.tag) { const z = l.d.filter((p) => p.v != null).pop(); if (z) s.append('text').attr('class', 'strong ax-tag').attr('x', x(z.p) + 7).attr('y', y(z.v) + 4).text(l.tag); }
      s.append('path').attr('d', line(l.d)).attr('fill', 'none').attr('stroke', l.c).attr('stroke-width', l.w).attr('stroke-dasharray', l.dash || null).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round');
      const pt = s.append('g').selectAll('circle').data(l.d.filter((p) => p.v != null)).join('circle').attr('cx', (p) => x(p.p)).attr('cy', (p) => y(p.v)).attr('r', l.me ? 3.5 : 8).attr('fill', l.me ? l.c : 'transparent');
      tipOn(pt, (p) => `<b>${esc(l.n)}</b><br>${ay(p.p)}: ${M.n} ${pc(p.v)}`); });
    const ty = S.tj ? String(+S.tj.slice(0, 4) - (S.tj.slice(5) < '09' ? 1 : 0)) : null;      // the school year in which it joined its trust
    if (ty && x(ty) != null) { const tx = x(ty) - x.step() / 2 + (S.join === ty ? 3 : 0); s.append('line').attr('x1', tx).attr('x2', tx).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#C9A24B').attr('stroke-width', 2);
      s.append('text').attr('x', tx > W * 0.6 ? tx - 5 : tx + 5).attr('text-anchor', tx > W * 0.6 ? 'end' : 'start').attr('y', H - m.b - 6).attr('class', 'strong').text(W < 520 ? 'Joined trust' : 'Joined ' + (S.tname || 'its trust').slice(0, 34)); }
    if (S.join && x(S.join) != null) { const jx = x(S.join) - x.step() / 2; s.append('line').attr('x1', jx).attr('x2', jx).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#C9A24B').attr('stroke-width', 1.5).attr('stroke-dasharray', '2 3'); }
    { const tg = s.selectAll('text.ax-tag').nodes().map((n) => ({n, y: +n.getAttribute('y')})).sort((a, b) => a.y - b.y); tg.forEach((t, i) => { if (i && t.y - tg[i - 1].y < 14) t.y = tg[i - 1].y + 14; t.n.setAttribute('y', t.y); }); }      // keep the numbers at the line ends apart
    key(el, lines.slice().reverse().map((l) => `<i class="ln" style="border-color:${l.c}${l.dash ? ';border-top-style:dashed' : ''}"></i>${l.tag ? l.tag + ' ' : ''}${esc(l.n)}`).concat(S.join ? ['<i class="ln" style="border-color:#C9A24B;border-top-style:dotted"></i>Earlier years are from the predecessor school'] : [], ty && x(ty) != null ? [`<i class="ln" style="border-color:#C9A24B"></i>Joined ${esc(S.tname || 'its trust')}, ${month(S.tj)}` + (S.tprev ? `, from ${esc(S.tprev)}` : '')] : []));
    { const cols = lines.slice().reverse(); put('sx-hist', () => ({cols: [{t: 'School year'}].concat(cols.map((l) => PCT(l.n))), rows: yrs.map((p, i) => ({cells: [ay(p)].concat(cols.map((l) => r1(l.d[i].v)))})), note: cap(M.n) + ' in each full school year. No figures were published for 2019/20.' + (S.join ? ` Figures before ${ay(S.join)} are from the predecessor school.` : '')})); }
    const a = S.h[B.base], b = S.h[B.fy_last]; let t = '';
    if (b) { t = `In ${ay(B.fy_last)}, ${M.n} was <b>${pc(b[M.i])}</b>`; if (a) { const d = gap(b[M.i], a[M.i]); t += d === 0 ? `, the same as in ${ay(B.base)}, the last full year before the pandemic.` : `, <b>${pts(d)}</b> points ${d < 0 ? 'lower' : 'higher'} than in ${ay(B.base)}, the last full year before the pandemic (${pc(a[M.i])}).`; } else t += '.'; }
    $('sx-hist-r').innerHTML = t;
  }

  function changed() {
    const el = $('sx-chg'); if (!dist) return;
    const a = S.h[B.base], b = S.h[B.fy_last], mine = a && b ? rd(b[1], a[1]) : null;
    const laIx = dist.la[dist.urn.indexOf(+urn)], ticks = dist.chg.filter((v, i) => dist.la[i] === laIx && dist.urn[i] !== +urn);
    const v = strip(el, dist.chg, mine, ticks, 25, 'Change in overall absence since ' + ay(B.base), (t, own) => (t > 0 ? '+' : t < 0 ? '−' : '') + (Math.abs(t) / 100).toFixed(own ? 1 : (Math.abs(t) % 100 ? 1 : 0)) + (own ? ' points' : ''), true);
    key(el, [`<i style="background:${SOFT}"></i>${PH[S.ph].replace(/^./, (c) => c.toUpperCase())} with figures for both years (${v.length.toLocaleString('en-GB')})`, `<i style="background:${MUTED};width:2px;height:12px"></i>Other schools in its local authority`]);
    put('sx-chg', () => binTable(v, mine, 'Change in overall absence, in points', cap(PH[S.ph]) + ' in England', (t) => (t > 0 ? '+' : t < 0 ? '−' : '') + (Math.abs(t) / 100).toFixed(2)));
    const med = d3.median(v), up = Math.round(100 * v.filter((x) => x > 0).length / v.length);
    { const d = a && b && a[1] != null && b[1] != null ? gap(b[1], a[1]) : null; finding(el.closest('section').querySelector('h2'), 'Since before the pandemic', d == null ? null : `Overall absence is ${d === 0 ? 'the same as' : pts(d) + ' points ' + (d > 0 ? 'higher than' : 'lower than')} in ${ay(B.base)}; across England, ${up}% of ${PH[S.ph]} are higher than they were`); }
    $('sx-chg-r').innerHTML = (mine == null ? `This school does not have figures for both years, so it is not marked. ` : `Overall absence here ${gap(b[1], a[1]) === 0 ? 'was unchanged' : (mine > 0 ? 'rose' : 'fell') + ` by <b>${pts(gap(b[1], a[1]))}</b> points`} between ${ay(B.base)} and ${ay(B.fy_last)}. `)
      + `Absence was higher in ${ay(B.fy_last)} than in ${ay(B.base)} at <b>${up}%</b> of ${PH[S.ph]}. At the middle school it ${med >= 0 ? 'rose' : 'fell'} by ${(Math.abs(med) / 100).toFixed(1)} points.`;
  }

  function chips(others) {
    const c = $('sx-chips'); c.innerHTML = '';
    others.forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ax-chip'; b.innerHTML = `<span class="ax-num">${i + 1}</span>${esc(o.s.n)} <span aria-hidden="true">×</span>`; b.setAttribute('aria-label', 'Remove ' + o.s.n);
      b.addEventListener('click', () => { vs = vs.filter((u) => u !== o.u); go(); }); c.appendChild(b); });
    $('sx-q2').disabled = vs.length >= 4; $('sx-q2').placeholder = vs.length >= 4 ? 'Four schools added' : 'Add a school';
  }

  // side by side: this school, any added, its local authority and England, set out as on area and trust pages
  function side(others) {
    const L = B.latest, P1 = B.periods.filter((p) => p.endsWith('AS') && p < L).pop(), d = (a, b) => (a == null || b == null ? null : rd(a, b)), sg = (v) => { const t = Math.round(v / 10); return (t > 0 ? '+' : t < 0 ? '−' : '') + (Math.abs(t) / 10).toFixed(1); };
    const sch = (name, h, col, me) => { const g = (p, i) => (h && h[p] ? h[p][i] : null); return {name, col, me, abs: g(L, 1), pa: g(L, 3), yr: d(g(L, 1), g(P1, 1)), yrp: d(g(L, 3), g(P1, 3)), base: d(g(B.fy_last, 1), g(B.base, 1))}; };
    const grp = (name, a) => { const g = (p, i) => (bench(a, S.ph, p) || [])[i]; return {name, col: MUTED, ref: true, abs: g(L, 0), pa: g(L, 2), yr: d(g(L, 0), g(P1, 0)), yrp: d(g(L, 2), g(P1, 2)), base: d(g(B.fy_last, 0), g(B.base, 0))}; };
    const rows = [sch(S.n, S.h, INK, true)].concat(others.map((o, i) => Object.assign(sch(o.s.n, o.s.h, OTHERS[i % 4]), {tag: i + 1}))).concat([grp((B.la_names[S.la] || 'Local authority') + ' ' + PH[S.ph], S.la), grp('England ' + PH[S.ph], 'E')]);
    const e = rows[rows.length - 1], cell = (v, ref, f, r) => (v == null ? '<td class="n">–</td>' : `<td class="n">${f(v)}</td>`);      // no green or rust on a named school's figures (Mark, 23 November)
    $('sx-cmp-s').textContent = `Overall absence is the share of sessions (mornings and afternoons) that pupils missed. Persistent absence is the share of pupils who missed a tenth or more of their sessions. The first two columns are the autumn and spring terms ${ay(L)}. “In a year” is the change from the same two terms a year earlier, and “since 2018/19” the change between the full years ${ay(B.base)} and ${ay(B.fy_last)}, both in percentage points.`;
    $('sx-cmp').innerHTML = '<thead><tr><th>School</th><th class="n">Overall absence</th><th class="n">Persistent absence</th><th class="n">Overall, in a year</th><th class="n">Persistent, in a year</th><th class="n">Overall, since 2018/19</th></tr></thead><tbody>' + rows.map((r) =>
      `<tr><td>${r.tag ? '<span class="ax-num">' + r.tag + '</span>' : `<i class="ax-sw" style="background:${r.col}${r.me ? ';transform:rotate(45deg)' : ''}"></i>`}${r.me ? '<b>' + esc(r.name) + '</b>' : esc(r.name)}</td>${cell(r.abs, e.abs, pc, r)}${cell(r.pa, e.pa, pc, r)}${cell(r.yr, e.yr, sg, r)}${cell(r.yrp, e.yrp, sg, r)}${cell(r.base, e.base, sg, r)}</tr>`).join('') + '</tbody>';
  }

  let token = 0;
  function draw() {
    const t = ++token;
    Promise.all(vs.map((u) => school(u).then((s) => (s ? {u, s} : null)))).then((o) => { if (t !== token) return; const others = o.filter(Boolean);
      head(); side(others); readings(); position(); yearChart(others); changed(); chips(others); more(); });
  }

  /* ---------- more about the school: kinds of absence, its similar schools one by one, results, rank ---------- */
  const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const getNames = () => { if (!namesP) namesP = d3.json('/attendance/data/schools.json').then((j) => { names = new Map(j.data.urn.map((u, i) => [u, {urn: u, name: j.data.name[i], town: j.data.town[i]}])); X.refresh(); }); return namesP; };
  const shownEl = (el) => !!(el && el.offsetParent && el.getBoundingClientRect().top < innerHeight * 2);          /* a lower section draws as the reader nears it, so the first view stays light */
  const KIND = [['Illness', '#0B1A2E'], ['Other authorised absence', '#4A5B76'], ['Unauthorised holiday', '#8D9AB0'], ['Other unauthorised absence', '#C9D0DB']];
  const parts = (o, u, ill, hol) => (o == null || u == null || ill == null || hol == null ? null : [ill, Math.max(0, o - u - ill), hol, Math.max(0, u - hol)]);

  function kindsCard() {
    const card = $('sx-kind-c'), el = $('sx-kind'), L = B.latest, now = S.h[L], e = bench('E', S.ph, L), l = bench(S.la, S.ph, L), K = B.kinds || {};
    const mine = now && parts(now[1], now[2], now[4], now[5]); card.hidden = !mine; if (!mine) return;
    const grp = (b, k) => (b && k ? parts(b[0], b[1], k[0], k[1]) : null);
    const rows = [[S.n, mine, true], [`Its ${S.nn ? S.nn.length : ''} similar schools`, S.sim && S.simk ? parts(S.sim[0], S.sim[1], S.simk[0], S.simk[1]) : null], [(B.la_names[S.la] || 'Local authority') + ' ' + PH[S.ph], l && l[3] >= 3 ? grp(l, K[S.la] && K[S.la][S.ph]) : null], ['England ' + PH[S.ph], grp(e, K.E && K.E[S.ph])]].filter((r) => r[1]);
    const W = width(el), narrow = W < 560, lab = narrow ? 0 : 230, rh = narrow ? 56 : 40, m = {l: lab + 8, r: 58, t: 6, b: 26}, H = m.t + rows.length * rh + m.b, sv = svg(el, W, H, 'Kinds of absence at the school and its comparisons');
    const x = d3.scaleLinear([0, d3.max(rows, (r) => d3.sum(r[1])) * 1.02], [m.l, W - m.r]);
    x.ticks(narrow ? 4 : 6).forEach((t) => { sv.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', GRID); sv.append('text').attr('x', x(t)).attr('y', H - 8).attr('text-anchor', 'middle').text((t / 100) + '%'); });
    rows.forEach((r, i) => { const y = m.t + i * rh + (narrow ? 22 : 8), bh = narrow ? 22 : 24; let acc = 0;
      sv.append('text').attr('x', narrow ? m.l : lab).attr('y', narrow ? y - 6 : y + bh / 2 + 4).attr('text-anchor', narrow ? 'start' : 'end').attr('class', r[2] ? 'strong' : null).text(r[0].length > 38 ? r[0].slice(0, 36) + '…' : r[0]);
      r[1].forEach((v, k) => { tipOn(sv.append('rect').datum({v, k, n: r[0]}).attr('x', x(acc)).attr('y', y).attr('width', Math.max(0, x(acc + v) - x(acc) - 1)).attr('height', bh).attr('fill', KIND[k][1]), (d) => `<b>${esc(d.n)}</b><br>${KIND[d.k][0]}: ${pc(d.v)} of sessions`); acc += v; });
      sv.append('text').attr('x', x(acc) + 6).attr('y', y + bh / 2 + 4).attr('class', r[2] ? 'strong' : null).text(pc(acc)); });
    put('sx-kind', () => ({cols: [{t: 'School or comparison'}].concat(KIND.map((k) => PCT(k[0])), [PCT('Overall absence')]), rows: rows.map((r) => ({me: r[2], cells: [r[0]].concat(r[1].map(r1), [r1(d3.sum(r[1]))])})), note: 'Each figure is rounded once, so the four kinds can differ from overall absence by 0.1.'}));
    key(el, KIND.map((k) => `<i style="background:${k[1]}"></i>${k[0]}`));
    const cmp = rows[1], d = cmp ? mine.map((v, k) => [k, gap(v, cmp[1][k]), Math.abs(v - cmp[1][k])]).sort((a, b) => b[2] - a[2])[0] : null          /* which kind differs most is decided on the unrounded figures */, cn = cmp ? cmp[0].replace(/^Its/, 'its') : '';
    finding(card.querySelector('h2'), 'Kinds of absence', d && d[1] !== 0 ? `${KIND[d[0]][0]} is where it differs most from ${cn}` : null);
    $('sx-kind-r').innerHTML = `Of the <b>${pc(now[1])}</b> of sessions missed at ${esc(S.n)}, illness was <b>${pc(mine[0])}</b>, other authorised absence <b>${pc(mine[1])}</b>, unauthorised holiday <b>${pc(mine[2])}</b> and other unauthorised absence <b>${pc(mine[3])}</b>.` + (d && d[1] !== 0 ? ` ${KIND[d[0]][0]} was <b>${pts(d[1])}</b> points ${d[1] > 0 ? 'higher' : 'lower'} than across ${cn} (${pc(cmp[1][d[0]])}).` : '');
  }

  // the similar schools one by one, from the same file as the national picture
  const simRows = () => { if (!dist || !S.nn) return null; const ix = new Map(dist.urn.map((u, i) => [u, i]));
    return S.nn.concat([+urn]).map((u) => { const i = ix.get(u); return i == null ? null : {urn: u, me: u === +urn, abs: dist.abs[i], pa: dist.pa[i], yr: dist.abs1 && dist.abs1[i] != null ? gap(dist.abs[i], dist.abs1[i]) : null, a8: dist.a8 ? dist.a8[i] : null, res: S.ph === 'P' ? (dist.rwm ? dist.rwm[i] : null) : (dist.a8 ? dist.a8[i] : null)}; }).filter(Boolean); };

  function amongCard() {
    const card = $('sx-among-c'), el = $('sx-among'), M = MEAS[meas], R = simRows(); card.hidden = !S.nn || !S.sim; if (card.hidden || !R || !shownEl(card)) return;
    const k = meas === 'pa' ? 'pa' : 'abs', me = R.find((r) => r.me), oth = R.filter((r) => !r.me && r[k] != null); if (!me || me[k] == null || oth.length < 5) { card.hidden = true; return; }
    { const play = random && guessFor !== urn, g = $('sx-guess'); g.hidden = !play; el.hidden = play; $('sx-among-r').hidden = play; card.querySelector('.sx-meas').hidden = play;
      if (play) { const inp = $('sx-guess-n'); inp.max = oth.length; $('sx-guess-q').textContent = `Before you look: how many of its ${oth.length} similar schools do you think had higher overall absence than ${S.n}?`; finding(card.querySelector('h2'), 'Among its similar schools', 'Guess first'); put('sx-among', null); return; } }          // no table either, until the guess is made or skipped
    const W = width(el), m = {l: 14, r: 14, t: 16, b: 30}, rad = W < 560 ? 5 : 6, xs = oth.map((r) => r[k]).concat([me[k]]), pad = (d3.max(xs) - d3.min(xs)) * 0.06 + 20;
    const x = d3.scaleLinear([d3.min(xs) - pad, d3.max(xs) + pad], [m.l, W - m.r]), placed = [];
    oth.slice().sort((a, b) => a[k] - b[k]).forEach((r) => { const cx = x(r[k]); let lane = 0; while (placed.some((q) => q.lane === lane && Math.abs(q.cx - cx) < rad * 2 + 1)) lane++; placed.push({cx, lane, r}); });
    const lanes = d3.max(placed, (q) => q.lane) + 1, H = m.t + Math.max(3, lanes) * (rad * 2 + 2) + 16 + m.b, base = H - m.b - rad - 4, sv = svg(el, W, H, `${M.n} at the school and each of its similar schools`);
    x.ticks(W < 560 ? 4 : 7).forEach((t) => { sv.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', GRID); sv.append('text').attr('x', x(t)).attr('y', H - 8).attr('text-anchor', 'middle').text((t / 100) + '%'); });
    const sorted = oth.map((r) => r[k]).sort(d3.ascending), q1 = d3.quantile(sorted, 0.25), med = d3.quantile(sorted, 0.5), q3 = d3.quantile(sorted, 0.75);
    sv.append('rect').attr('x', x(q1)).attr('width', Math.max(1, x(q3) - x(q1))).attr('y', m.t).attr('height', H - m.b - m.t).attr('fill', '#F4F5F8');
    sv.append('line').attr('x1', x(med)).attr('x2', x(med)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', MUTED).attr('stroke-dasharray', '3 3');
    tipOn(sv.append('g').selectAll('circle').data(placed).join('circle').attr('cx', (q) => q.cx).attr('cy', (q) => base - q.lane * (rad * 2 + 2)).attr('r', rad).attr('fill', SOFT).attr('stroke', MUTED).attr('stroke-width', 0.6), (q) => `<b>${esc(names && names.get(q.r.urn) ? names.get(q.r.urn).name : 'A similar school')}</b><br>${cap(M.n)}: ${pc(q.r[k])}`);
    sv.append('path').attr('d', d3.symbol(d3.symbolDiamond, 150)()).attr('transform', `translate(${x(me[k])},${m.t + 2})`).attr('fill', INK);
    sv.append('line').attr('x1', x(me[k])).attr('x2', x(me[k])).attr('y1', m.t + 8).attr('y2', H - m.b).attr('stroke', INK).attr('stroke-width', 1.5);
    key(el, [`<i style="background:${INK};transform:rotate(45deg);width:10px"></i>${esc(S.n)}, ${pc(me[k])}`, `<i style="background:${SOFT};border-radius:50%;width:10px"></i>Each similar school`, `<i style="background:#F4F5F8;border:1px solid ${SOFT}"></i>The middle half`, `<i class="ln" style="border-color:${MUTED};border-top-style:dashed"></i>The middle school`]);
    put('sx-among', () => ({cols: [{t: 'School'}, PCT(cap(M.n))], rows: oth.concat([me]).sort((a, b) => a[k] - b[k]).map((r) => ({me: r.me, cells: [r.me ? S.n : nameOf(r.urn), r1(r[k])]})), note: `Lowest first. Among the similar schools the middle school had ${pc(med)}, and the middle half ran from ${pc(q1)} to ${pc(q3)}.`}));
    const hi = oth.filter((r) => gap(r[k], me[k]) > 0).length, lo = oth.filter((r) => gap(r[k], me[k]) < 0).length, same = oth.length - hi - lo;
    finding(card.querySelector('h2'), 'Among its similar schools', `${hi} of its ${oth.length} similar schools had higher ${M.n}, and ${lo} lower`);
    $('sx-among-r').innerHTML = (guessFor === urn && guessVal != null && k === 'abs' ? `You said <b>${guessVal}</b>; it is <b>${hi}</b>. ` : '') + `Of the ${oth.length} similar schools, <b>${hi}</b> had higher ${M.n} than ${esc(S.n)}’s ${pc(me[k])}, <b>${lo}</b> lower${same ? ` and ${same} the same to one decimal place` : ''}. The middle school of the ${oth.length} had <b>${pc(med)}</b>, and the middle half ran from <b>${pc(q1)}</b> to <b>${pc(q3)}</b>.`;
    if (!names) getNames();
  }

  function simTable() {
    const card = $('sx-simt-c'), R = simRows(); card.hidden = !S.nn || !S.sim; if (card.hidden || !R || !shownEl(card)) return;
    if (!names) { $('sx-simt').innerHTML = '<tbody><tr><td>Loading…</td></tr></tbody>'; getNames().then(() => { if (S) simTable(); }); return; }
    const nm = (r) => (r.me ? S.n : (names.get(r.urn) || {name: 'School ' + r.urn}).name), num = (v) => (v == null ? Infinity : v);
    const rows = R.slice().sort(simSort === 'name' ? (a, b) => nm(a).localeCompare(nm(b)) : (a, b) => num(a[simSort]) - num(b[simSort]) || nm(a).localeCompare(nm(b)));
    const mi = rows.findIndex((r) => r.me), fold = !simAll && rows.length > 10, shown = fold ? rows.filter((r, i) => i < 10 || r.me) : rows;
    const th = (k, t, c) => `<th${c ? ' class="' + c + '"' : ''} aria-sort="${simSort === k ? 'ascending' : 'none'}"><button type="button" class="ax-sortbtn" data-s="${k}">${t}</button></th>`;
    $('sx-simt').innerHTML = `<thead><tr><th class="n">#</th>${th('name', 'School')}${th('abs', 'Overall absence', 'n')}${th('pa', 'Persistent absence', 'n')}${th('yr', 'Overall, in a year', 'n sx-hide')}</tr></thead><tbody>` + shown.map((r) => { const i = rows.indexOf(r), t = names.get(r.urn);
      return `<tr${r.me ? ' class="me"' : ''}><td class="n">${i + 1}</td><td>${r.me ? '<b>' + esc(S.n) + '</b>' : `<a href="${AXsearch.href(r.urn)}">${esc(nm(r))}</a>${t && t.town ? ' <small>' + esc(t.town) + '</small>' : ''}`}</td><td class="n">${pc(r.abs)}</td><td class="n">${pc(r.pa)}</td><td class="n sx-hide">${r.yr == null ? '–' : r.yr === 0 ? '0.0' : (r.yr > 0 ? '+' : '−') + pts(r.yr)}</td></tr>`; }).join('') + '</tbody>';
    const more = $('sx-simt-more'); more.hidden = rows.length <= 10; more.textContent = simAll ? 'Show the first 10' : `Show all ${rows.length}`;
    $('sx-simt-s').textContent = `${S.n} and its ${R.length - 1} similar schools in the ${period(B.latest)}, in order of ${simSort === 'name' ? 'name' : simSort === 'yr' ? 'the change in overall absence in a year' : MEAS[simSort].n}, lowest first. Choose a column heading to change the order.` + (fold && mi >= 10 ? ` ${S.n} is ${ord(mi + 1)} of ${rows.length}.` : '');
  }

  function resultsCard() {
    const RL = S.ph === 'P' ? {n: 'reading, writing and maths', N: 'Reading, writing and maths at the expected standard', ax: 'Reading, writing and maths', f: (v) => Math.round(v) + '%', d: 0} : {n: 'Attainment 8', N: 'Attainment 8', ax: 'Attainment 8', f: (v) => v.toFixed(1), d: 1}, card = $('sx-res-c'), el = $('sx-res'), R = simRows(), me = R && R.find((r) => r.me), oth = R ? R.filter((r) => !r.me && r.res != null && r.abs != null) : [];
    card.hidden = !(S.ofs && R && me && me.res != null && me.abs != null && oth.length >= 10); if (card.hidden || !shownEl(card)) return;
    const W = width(el), H = Math.round(Math.min(420, Math.max(280, W * 0.5))), m = {t: 14, r: 16, b: 42, l: 46}, all = oth.concat([me]);
    const x = d3.scaleLinear(d3.extent(all, (r) => r.abs), [m.l + 10, W - m.r - 10]).nice(5), y = d3.scaleLinear(d3.extent(all, (r) => r.res), [H - m.b - 8, m.t + 8]).nice(5), sv = svg(el, W, H, 'Overall absence against ' + RL.n + ' at the school and its similar schools');
    x.ticks(W < 560 ? 4 : 7).forEach((t) => { sv.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', GRID); sv.append('text').attr('x', x(t)).attr('y', H - m.b + 16).attr('text-anchor', 'middle').text((t / 100) + '%'); });
    y.ticks(5).forEach((t) => { sv.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', GRID); sv.append('text').attr('x', m.l - 6).attr('y', y(t) + 4).attr('text-anchor', 'end').text(t); });
    sv.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 6).attr('text-anchor', 'middle').text('Overall absence, ' + period(B.latest));
    sv.append('text').attr('x', m.l - 38).attr('y', m.t + 2).text(RL.ax);
    sv.append('line').attr('x1', x(me.abs)).attr('x2', x(me.abs)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', SOFT); sv.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(me.res)).attr('y2', y(me.res)).attr('stroke', SOFT);
    tipOn(sv.append('g').selectAll('circle').data(oth).join('circle').attr('cx', (r) => x(r.abs)).attr('cy', (r) => y(r.res)).attr('r', W < 560 ? 5 : 6).attr('fill', SOFT).attr('stroke', MUTED).attr('stroke-width', 0.6), (r) => `<b>${esc(names && names.get(r.urn) ? names.get(r.urn).name : 'A similar school')}</b><br>Overall absence ${pc(r.abs)}<br>${RL.ax} ${RL.f(r.res)}`);
    sv.append('path').attr('d', d3.symbol(d3.symbolDiamond, 160)()).attr('transform', `translate(${x(me.abs)},${y(me.res)})`).attr('fill', INK);
    key(el, [`<i style="background:${INK};transform:rotate(45deg);width:10px"></i>${esc(S.n)}`, `<i style="background:${SOFT};border-radius:50%;width:10px"></i>Each similar school`]);
    put('sx-res', () => ({cols: [{t: 'School'}, PCT('Overall absence'), {t: RL.N, d: RL.d}], rows: oth.concat([me]).sort((a, b) => a.abs - b.abs).map((r) => ({me: r.me, cells: [r.me ? S.n : nameOf(r.urn), r1(r.abs), r.res]})), note: 'In order of overall absence, lowest first.'}));
    const q = (fa, fb) => oth.filter((r) => fa(gap(r.abs, me.abs)) && fb(r.res - me.res)).length, lowHigh = q((g) => g < 0, (d) => d > 0), highLow = q((g) => g > 0, (d) => d < 0);
    $('sx-res-r').innerHTML = `${esc(S.n)} had overall absence of <b>${pc(me.abs)}</b>` + (RL.n === 'Attainment 8' ? ` and Attainment 8 of <b>${RL.f(me.res)}</b>.` : `, and <b>${RL.f(me.res)}</b> of its pupils met the expected standard in reading, writing and maths.`) + ` Of the ${oth.length} similar schools with both figures, <b>${lowHigh}</b> had lower absence and a higher ${RL.n === 'Attainment 8' ? 'Attainment 8' : 'share meeting it'}, and <b>${highLow}</b> had higher absence and a lower one.` + (S.oe ? ` <a href="/explorer/school/${urn}/">See its results in the Ofsted Explorer</a>.` : '');
    if (!names) getNames();
  }

  function rankCard() {
    const card = $('sx-rank-c'), el = $('sx-rank'), rk = S.rk, ys = rk ? Object.keys(rk).sort() : []; card.hidden = ys.length < 2; if (card.hidden || !shownEl(card)) return;
    const W = width(el), H = Math.round(Math.min(340, Math.max(230, W * 0.4))), m = {t: 26, r: 30, b: 30, l: 46}, yrs = d3.range(+ys[0], +ys[ys.length - 1] + 1).map(String), top = d3.max(ys, (p) => rk[p][1]);
    const x = d3.scalePoint(yrs, [m.l + 10, W - m.r - 10]), y = d3.scaleLinear([1, top], [m.t, H - m.b]), sv = svg(el, W, H, 'The school’s place among its similar schools in each full school year');
    [1, Math.round(top / 2), top].forEach((t) => { sv.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', GRID); sv.append('text').attr('x', m.l - 6).attr('y', y(t) + 4).attr('text-anchor', 'end').text(ord(t)); });
    yrs.forEach((p) => sv.append('text').attr('x', x(p)).attr('y', H - 8).attr('text-anchor', 'middle').text(W < 560 ? "'" + ay(p).slice(2) : ay(p)));
    const d = ys.map((p) => ({p, r: rk[p][0], n: rk[p][1]}));
    sv.append('path').attr('d', d3.line().x((k) => x(k.p)).y((k) => y(k.r))(d)).attr('fill', 'none').attr('stroke', INK).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round');
    tipOn(sv.append('g').selectAll('circle').data(d).join('circle').attr('cx', (k) => x(k.p)).attr('cy', (k) => y(k.r)).attr('r', 5).attr('fill', INK), (k) => `<b>${ay(k.p)}</b><br>${ord(k.r)} lowest overall absence of ${k.n}`);
    d.forEach((k) => sv.append('text').attr('x', x(k.p)).attr('y', y(k.r) - 10).attr('text-anchor', 'middle').attr('class', 'strong').text(ord(k.r)));
    put('sx-rank', () => ({cols: [{t: 'School year'}, {t: 'Its place, lowest overall absence first'}, CNT('Schools with figures that year')], rows: d.map((k) => ({cells: [ay(k.p), ord(k.r), k.n]})), note: 'The school and the similar schools it has today. No figures were published for 2019/20.'}));
    const a = d[0], b = d[d.length - 1];
    finding(card.querySelector('h2'), 'Its place among similar schools', b.r === a.r ? `Its place among its similar schools was the same in ${ay(b.p)} as in ${ay(a.p)}` : `It has moved ${b.r < a.r ? 'towards lower' : 'towards higher'} absence among its similar schools since ${ay(a.p)}`);
    $('sx-rank-r').innerHTML = `In ${ay(a.p)}, ${esc(S.n)} had the <b>${ord(a.r)}</b> lowest overall absence of ${a.n} (itself and the similar schools with figures that year). In ${ay(b.p)} it had the <b>${ord(b.r)}</b> lowest of ${b.n}.`;
  }


  /* ---------- maps, neighbours and things to try (29 November 2026) ---------- */
  let gbP = null, GB = null, guessFor = null, guessVal = null, PULSE = null, pulseAsked = false, whatAt = null;
  const km = (i, j) => Math.hypot(dist.e[i] - dist.e[j], dist.n[i] - dist.n[j]) / 10;
  const nameOf = (u) => (names && names.get(u) ? names.get(u).name : 'A school');

  function mapCard() {
    const card = $('sx-map-c'), el = $('sx-map'); card.hidden = !S.nn || !S.sim || !dist || !dist.lng; if (card.hidden || !shownEl(card)) return;
    const ix = new Map(dist.urn.map((u, i) => [u, i])), me = ix.get(+urn), pts2 = S.nn.map((u) => ix.get(u)).filter((i) => i != null && dist.lng[i] != null);
    if (me == null || dist.lng[me] == null || pts2.length < 5) { card.hidden = true; return; }
    if (!GB) { if (!gbP) gbP = d3.json('/explorer/data/gb.json').then((g) => { GB = g; if (S) mapCard(); }).catch(() => { GB = {features: []}; }); }
    const W = width(el), H = Math.round(Math.min(640, Math.max(380, W * (W < 560 ? 1.15 : 0.7)))), sv = svg(el, W, H, 'A map of the school and its similar schools').style('overflow', 'hidden'), kmf = (k) => (k < 10 ? k.toFixed(1) : Math.round(k));
    const all = pts2.concat([me]), proj = d3.geoMercator().fitExtent([[18, 18], [W - 18, H - 18]], {type: 'MultiPoint', coordinates: all.map((i) => [dist.lng[i], dist.lat[i]])}), path = d3.geoPath(proj);
    if (GB) sv.append('g').selectAll('path').data(GB.features).join('path').attr('d', path).attr('fill', '#F4F5F8').attr('stroke', SOFT).attr('stroke-width', 0.8);
    const xy = (i) => proj([dist.lng[i], dist.lat[i]]);
    tipOn(sv.append('g').selectAll('circle').data(pts2).join('circle').attr('cx', (i) => xy(i)[0]).attr('cy', (i) => xy(i)[1]).attr('r', W < 560 ? 5 : 6).attr('fill', MUTED).attr('fill-opacity', 0.75).attr('stroke', '#fff').attr('stroke-width', 1),
      (i) => `<b>${esc(nameOf(dist.urn[i]))}</b><br>Overall absence ${pc(dist.abs[i])}<br>${kmf(km(i, me))} km away`);
    sv.append('path').attr('d', d3.symbol(d3.symbolDiamond, 170)()).attr('transform', `translate(${xy(me)})`).attr('fill', INK).attr('stroke', '#fff').attr('stroke-width', 1);
    key(el, [`<i style="background:${INK};transform:rotate(45deg);width:10px"></i>${esc(S.n)}`, `<i style="background:${MUTED};border-radius:50%;width:10px"></i>Each similar school`]);
    const d = pts2.map((i) => ({i, k: km(i, me)})).sort((a, b) => a.k - b.k), las = new Set(pts2.map((i) => dist.la[i])).size, near = d.filter((q) => q.k <= 40).length;
    put('sx-map', () => ({cols: [{t: 'School'}, {t: 'Town'}, {t: 'Distance', u: 'km', d: 1}, PCT('Overall absence')], rows: [{me: true, cells: [S.n, S.town, 0, r1(dist.abs[me])]}].concat(d.map((z) => ({cells: [nameOf(dist.urn[z.i]), (names && names.get(dist.urn[z.i]) || {}).town, z.k, r1(dist.abs[z.i])]}))), note: 'Distances are in a straight line, nearest first.'}));
    finding(card.querySelector('h2'), 'Where its similar schools are', near === 0 ? 'None of its similar schools is within 40 km' : `${near} of its ${pts2.length} similar schools ${near === 1 ? 'is' : 'are'} within 40 km`);
    $('sx-map-r').innerHTML = `Its ${pts2.length} similar schools are in <b>${las}</b> local authorities. The nearest${names ? ', ' + esc(nameOf(dist.urn[d[0].i])) + ',' : ''} is <b>${kmf(d[0].k)} km</b> away and the furthest <b>${kmf(d[d.length - 1].k)} km</b>. Similar schools are matched on their pupils and circumstances, not on where they are.`;
    if (!names) getNames().then(() => { if (S) mapCard(); });
  }

  function nearCard() {
    const card = $('sx-near-c'); card.hidden = !dist || !dist.e; if (card.hidden || !shownEl(card)) return;
    const me = dist.urn.indexOf(+urn); if (me < 0 || dist.e[me] == null) { card.hidden = true; return; }
    if (!names) { $('sx-near').innerHTML = '<tbody><tr><td>Loading…</td></tr></tbody>'; getNames().then(() => { if (S) nearCard(); }); return; }
    const rows = d3.range(dist.urn.length).filter((i) => i !== me && dist.e[i] != null && dist.abs[i] != null).map((i) => ({i, k: km(i, me)})).sort((a, b) => a.k - b.k).slice(0, 10);
    if (rows.length < 3) { card.hidden = true; return; }
    const row = (i, k, mine) => { const u = dist.urn[i], t = names.get(u); return `<tr${mine ? ' class="me"' : ''}><td>${mine ? '<b>' + esc(S.n) + '</b>' : `<a href="${AXsearch.href(u)}">${esc(nameOf(u))}</a>${t && t.town ? ' <small>' + esc(t.town) + '</small>' : ''}`}</td><td class="n">${mine ? '' : (k < 10 ? k.toFixed(1) : Math.round(k)) + ' km'}</td><td class="n">${pc(dist.abs[i])}</td><td class="n">${pc(dist.pa[i])}</td></tr>`; };
    $('sx-near').innerHTML = '<thead><tr><th>School</th><th class="n">Distance</th><th class="n">Overall absence</th><th class="n">Persistent absence</th></tr></thead><tbody>' + row(me, 0, true) + rows.map((r) => row(r.i, r.k)).join('') + '</tbody>';
    const hi = rows.filter((r) => gap(dist.abs[r.i], dist.abs[me]) > 0).length, lo = rows.filter((r) => gap(dist.abs[r.i], dist.abs[me]) < 0).length;
    finding(card.querySelector('h2'), 'Schools near here', `${hi} of the ${rows.length} nearest ${PH[S.ph]} had higher overall absence, and ${lo} lower`);
    $('sx-near-s').textContent = `The ${rows.length} ${PH[S.ph]} nearest to ${S.n} in a straight line, in the ${period(B.latest)}. Nearby schools can serve very different pupils, so this is a view of the neighbourhood, not a like-for-like comparison.`;
  }

  function whatIf() {
    const card = $('sx-what-c'), R = simRows(), me = R && R.find((r) => r.me), oth = R ? R.filter((r) => !r.me && r.abs != null) : [];
    card.hidden = !(S.sim && me && me.abs != null && oth.length >= 5); if (card.hidden || !shownEl(card)) return;
    const sorted = oth.map((r) => r.abs).sort(d3.ascending), med = d3.quantile(sorted, 0.5), now = Math.round(me.abs / 10), lo = Math.min(now - 1, Math.round(sorted[0] / 10)), sl = $('sx-what');
    if (sl.dataset.u !== urn) { sl.dataset.u = urn; sl.min = lo; sl.max = now; sl.step = 1; whatAt = Math.max(lo, Math.min(now, Math.round(med / 10))); sl.value = whatAt; }
    const at = +sl.value, cut = now - at, below = oth.filter((r) => Math.round(r.abs / 10) > at).length, nowBelow = oth.filter((r) => Math.round(r.abs / 10) > now).length;
    $('sx-what-v').textContent = (at / 10).toFixed(1) + '%';
    finding(card.querySelector('h2'), 'What would it take?', now <= Math.round(med / 10) ? 'Its overall absence is already at or below the middle of its similar schools' : `Matching the middle of its similar schools would mean ${((now - Math.round(med / 10)) / 10).toFixed(1)} fewer sessions missed in every 100`);
    $('sx-what-r').innerHTML = cut === 0 ? `At its present <b>${pc(me.abs)}</b>, ${esc(S.n)} has lower overall absence than <b>${nowBelow}</b> of its ${oth.length} similar schools. Move the slider to see what a lower figure would mean.`
      : `At <b>${(at / 10).toFixed(1)}%</b> in place of ${pc(me.abs)}, pupils at ${esc(S.n)} would miss <b>${(cut / 10).toFixed(1)}</b> fewer sessions in every 100, about one more day in school for each pupil every <b>${Math.round(200 / (cut / 10) / 2)}</b> school days. It would then have lower overall absence than <b>${below}</b> of its ${oth.length} similar schools, against ${nowBelow} now.` + (at === Math.round(med / 10) ? ' That is the middle of its similar schools.' : '');
  }

  function movedCard() {
    const card = $('sx-moved-c'), R = simRows(); card.hidden = !S.nn || !S.sim || !dist || !dist.chg; if (card.hidden || !R || !shownEl(card)) return;
    const ix = new Map(dist.urn.map((u, i) => [u, i])), rows = R.filter((r) => !r.me && dist.chg[ix.get(r.urn)] != null).map((r) => ({urn: r.urn, c: gap(dist.chg[ix.get(r.urn)], 0), abs: r.abs})).sort((a, b) => a.c - b.c), mine = dist.chg[ix.get(+urn)];
    if (rows.length < 10) { card.hidden = true; return; }
    if (!names) { $('sx-moved').innerHTML = '<tbody><tr><td>Loading…</td></tr></tbody>'; getNames().then(() => { if (S) movedCard(); }); return; }
    const fell = rows.filter((r) => r.c < 0).length, sg = (c) => (c === 0 ? '0.0' : (c > 0 ? '+' : '−') + pts(c));
    $('sx-moved').innerHTML = `<thead><tr><th>School</th><th class="n">Change since ${ay(B.base)}</th><th class="n">Overall absence now</th></tr></thead><tbody>` + rows.slice(0, 5).map((r) => { const t = names.get(r.urn); return `<tr><td><a href="${AXsearch.href(r.urn)}">${esc(nameOf(r.urn))}</a>${t && t.town ? ' <small>' + esc(t.town) + '</small>' : ''}</td><td class="n">${sg(r.c)}</td><td class="n">${pc(r.abs)}</td></tr>`; }).join('') + '</tbody>';
    finding(card.querySelector('h2'), 'Similar schools that moved', fell ? `Overall absence is lower than in ${ay(B.base)} at ${fell} of its ${rows.length} similar schools` : `Overall absence is higher than in ${ay(B.base)} at every one of its ${rows.length} similar schools`);
    $('sx-moved-s').textContent = `The five similar schools where overall absence changed most towards lower absence between the full school years ${ay(B.base)} and ${ay(B.fy_last)}, in percentage points.` + (mine != null ? ` At ${S.n} the change was ${sg(gap(mine, 0))}.` : '') + ' A change in a school’s figure has many causes, and this list makes no claim about them.';
  }

  function clockLine() {
    const el = $('sx-clock'); el.hidden = true; if (!shownEl($('sx-period'))) return;
    if (!PULSE) { if (!pulseAsked) { pulseAsked = true; d3.json('/attendance/data/pulse.json').then((j) => { PULSE = j; if (S) clockLine(); }).catch(() => {}); } return; }
    const yr = String(PULSE.years[PULSE.years.length - 1]), a = PULSE.ytd[S.la] && PULSE.ytd[S.la][yr] && PULSE.ytd[S.la][yr][S.ph], e = PULSE.ytd[PULSE.areas[0].c][yr][S.ph], days = PULSE.days[yr], last = days && days[days.length - 1];
    if (!a || !e || a.abs == null || !last) return; const d = gap(a.abs, e.abs), la = B.la_names[S.la] || 'its local authority';
    el.innerHTML = `<b>This school year so far.</b> The DfE publishes no in-year figures for a single school. Across ${esc(la)}’s ${PH[S.ph]}, <b>${pc(a.abs)}</b> of sessions have been missed since September ${yr}, up to ${date(last)}, ${d === 0 ? 'the same as' : pts(d) + ' points ' + (d < 0 ? 'lower than' : 'higher than')} England’s ${pc(e.abs)}. <a href="/attendance/areas/#area=${S.la}&phase=${S.ph}">See ${esc(la)} day by day</a>.`;
    el.hidden = false;
  }

  /* A reading word for persistent absence against the similar schools, on the rule the Ofsted Explorer uses for results:
     Above or Below when the gap is beyond chance for a school of this size (1.96 standard errors of a proportion at the
     school's own rate), Well above or Well below when it is also larger than the spread between the similar schools.
     Persistent absence only: no pupil-level spread is published for sessions missed, so overall absence gets no word. */
  function paReading() {
    const now = S && S.h[B.latest]; if (!now || !S.sim || S.sim[2] == null) return null;
    const p = now[3] / 10000, n = now[0]; if (!(p > 0 && p < 1) || n < 30) return null;
    const half = 196 * Math.sqrt(p * (1 - p) / n), g = (now[3] - S.sim[2]) / 100;
    let sd = null; if (dist && S.nn) { const ix = new Map(dist.urn.map((u, i) => [u, i])), v = S.nn.map((u) => ix.get(u)).filter((i) => i != null && dist.pa[i] != null).map((i) => dist.pa[i] / 100); if (v.length >= 10) sd = d3.deviation(v); }
    const beyond = Math.abs(g) > half, well = beyond && sd != null && Math.abs(g) > sd;
    const word = !beyond ? 'Close to' : (well ? 'Well ' : '') + (g > 0 ? (well ? 'above' : 'Above') : (well ? 'below' : 'Below'));
    return {word, text: `On the rule the Ofsted Explorer uses for results, persistent absence here reads as <b>${word}</b> its ${S.nn.length} similar schools` + (beyond ? ` (${g > 0 ? 'higher' : 'lower'} persistent absence)` : '') + '.'};
  }

  function extras() { if (!S) return; const b = $('sx-brief'), h = AXsearch.href(urn); b.href = h + (h.includes('?') ? '&' : '?') + 'brief=governor&show=' + encodeURIComponent('Summary,Three ways,Among similar,Rank');
    const now = S.h[B.latest], one = $('sx-one'); one.hidden = !(now && now[0]); if (now && now[0]) one.innerHTML = `<b>How much one pupil moves the figure.</b> With ${now[0].toLocaleString('en-GB')} pupils on roll, one pupil more or fewer who is persistently absent moves persistent absence by <b>${(100 / now[0]).toFixed(now[0] < 1000 ? 1 : 2)}</b> points, and one pupil who missed every session would add the same to overall absence. A gap smaller than a few pupils’ worth is not a firm difference.` + (() => { const p = now[3] / 10000, n = now[0]; if (!(p > 0 && p < 1) || n < 30 || !S.sim || S.sim[2] == null) return ''; const half = 196 * Math.sqrt(p * (1 - p) / n), g = Math.abs(now[3] - S.sim[2]) / 100;
      return ` <b>By chance alone</b>, a school of this size with persistent absence of ${pc(now[3])} would be expected to vary by about <b>${half.toFixed(1)}</b> points either way from one group of pupils to the next (19 times in 20). Its gap of ${pts(gap(now[3], S.sim[2]))} points from its similar schools is ${Math.round(g * 10) === Math.round(half * 10) ? 'about the same as that' + (g > half ? ', just beyond it' : ', just within it') : g > half ? 'larger than that' : 'within that, so it could be chance'}.` + (() => { const r = paReading(); return r ? ' ' + r.text : ''; })(); })();
    clockLine(); mapCard(); nearCard(); whatIf(); movedCard(); }
  function more() { if (!S) return; kindsCard(); amongCard(); simTable(); resultsCard(); rankCard(); extras(); }
  /* the address names the school on screen, and the schools beside it. Inside the school's own page (look/att.js) the page keeps its address and only the schools beside it are added */
  const embed = !!window.AXembed, brief = /[?&]brief=/.test(location.search);
  const address = (push) => { if (embed) { const q = new URLSearchParams(location.search); vs.length ? q.set('vs', vs.join(',')) : q.delete('vs'); const s = String(q).replace(/%2C/g, ','); history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash); return; }
    history[push ? 'pushState' : 'replaceState'](null, '', AXsearch.href(urn, vs.length ? '#vs=' + vs.join(',') : '')); };
  const whole = (u) => (/^(localhost|127\.)/.test(location.hostname) ? `/explorer/school/${u}/?view=attendance` : `/attendance/school/${u}/`);          // one page a school: the site sends the second address to the first
  function go() { random = false; address(false); stamp(); draw(); }
  function open(u, push) {
    school(u).then((s) => s && withLa(s)).then((s) => { if (!s) { $('sx-name').textContent = 'School not found'; $('sx-meta').textContent = 'No school with that number is in the newest release of attendance figures. It may have closed, joined a trust under a new number, or have too few pupils to show. Search for it by name below.'; $('sx-body').hidden = true; return; }
      if (push && s.oe && !embed && !brief) { location.assign(whole(u)); return; }          // a school the reader chose opens on its one page
      urn = String(u); S = s; if (push) random = false;
      // the address always names the school on screen, so a copied link opens the same school for the next person
      if (!push && !embed) address(false); vs = vs.filter((x) => x !== urn); $('sx-body').hidden = false; dist = null;
      if (push) address(true);
      stamp(); draw(); getDist(S.ph).then((d) => { if (urn === String(u)) { dist = d; position(); changed(); more(); } }); })
      .catch((e) => { console.error(e); $('sx-meta').textContent = 'The school data could not be loaded. Please try again shortly.'; });
  }

  (window.AXcore = d3.json('/attendance/data/core.json')).then((j) => {          // shared with places.js, whose line on how fresh the figures are must be in place before the page shows
    B = j; mountBars(); const u = AXsearch.urn(); if (window.AXtools && $('ax-places')) AXtools.renderPins($('ax-places'));
    vs = ((embed ? new URLSearchParams(location.search) : new URLSearchParams(location.hash.slice(1))).get('vs') || '').split(',').filter((x) => /^\d{5,7}$/.test(x)).slice(0, 4);
    AXsearch($('sx-q'), $('sx-list'), (r) => { if (r.kind) { AXsearch.go(r); return; } open(r.urn, true); scrollTo({top: 0}); }, true);
    AXsearch($('sx-q2'), $('sx-list2'), (r) => { const k = String(r.urn); if (k !== urn && !vs.includes(k) && vs.length < 4) { vs.push(k); go(); } });
    document.addEventListener('click', (e) => { const b = e.target.closest('.sx-meas button'); if (b && b.dataset.m !== meas) { meas = b.dataset.m; draw(); } });          // the choice sits beside each chart it changes
    let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; if (S) draw(); } }); addEventListener('ax-redraw', () => { if (S) { draw(); if (dist) { position(); changed(); } } });
    /* sections drawn once as they come near; drawn again only if the school, the measure, the width or the data loaded change */
    { const LAZY = [['sx-kind-c', kindsCard], ['sx-among-c', amongCard], ['sx-what-c', whatIf], ['sx-simt-c', simTable], ['sx-map-c', mapCard], ['sx-res-c', resultsCard], ['sx-moved-c', movedCard], ['sx-rank-c', rankCard], ['sx-near-c', nearCard]];
      let t = null; const near = () => { t = null; if (!S) return; const k = [urn, meas, innerWidth, dist ? 1 : 0, names ? 1 : 0, GB ? 1 : 0].join('|');
        LAZY.forEach(([id, fn]) => { const c = $(id); if (!c || c.dataset.k === k) return; fn(); if (shownEl(c)) c.dataset.k = k; }); };
      addEventListener('scroll', () => { if (!t) t = setTimeout(near, 150); }, {passive: true}); }
    $('sx-simt').addEventListener('click', (e) => { const b = e.target.closest('.ax-sortbtn'); if (b) { simSort = b.dataset.s; simTable(); } });
    $('sx-guess').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const v = $('sx-guess-n').value; guessFor = urn; guessVal = b.dataset.g === 'go' && v !== '' ? Math.max(0, Math.round(+v)) : null; if (meas !== 'abs' && guessVal != null) meas = 'abs'; amongCard(); });
    $('sx-what').addEventListener('input', whatIf);
    $('sx-simt-more').addEventListener('click', () => { simAll = !simAll; simTable(); });
    if (!embed) addEventListener('popstate', () => { const p = AXsearch.urn(); if (p) open(p, false); });
    // with no school chosen, open on a secondary picked at random, as the Ofsted Explorer does; the address stays unchanged until someone chooses
    const another = () => d3.json('/attendance/data/open.json').then((l) => { random = true; vs = []; open(l[Math.floor(Math.random() * l.length)], false); });          // every secondary school's number and nothing else
    $('sx-another').addEventListener('click', another);
    window.AXschool = {open: (v) => { vs = []; random = false; if (embed) address(false); open(v, false); }};
    if (u) open(u, false); else another();
  }).catch((e) => { console.error(e); $('sx-meta').textContent = 'The school data could not be loaded. Please try again shortly.'; });
})();
